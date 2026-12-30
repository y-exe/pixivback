// Wayback Machine で pixiv 作品ページのスナップショットを探す
import type { WaybackSnapshot } from "./types";

const BASE = "https://archive.org/wayback/available";
const UA = "pixivback/0.1 (dead pixiv recovery)";

/** 対象URLの最新スナップショット (無ければ null) */
async function closest(target: string): Promise<WaybackSnapshot | null> {
  const res = await fetch(`${BASE}?url=${encodeURIComponent(target)}`, {
    headers: { "User-Agent": UA },
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = (await res.json()) as {
    archived_snapshots?: { closest?: { url?: string; timestamp?: string; status?: string } };
  };
  const s = json.archived_snapshots?.closest;
  if (!s?.url || s.status !== "200") return null;
  return { url: s.url, timestamp: s.timestamp ?? "" };
}

/** 削除済み pixiv 作品のアーカイブを探す (現行URLと旧URL形式の両方) */
export async function waybackPixivArtwork(pixivId: string): Promise<WaybackSnapshot[]> {
  const settled = await Promise.allSettled([
    closest(`www.pixiv.net/artworks/${pixivId}`),
    closest(`www.pixiv.net/member_illust.php?mode=medium&illust_id=${pixivId}`),
  ]);
  const out: WaybackSnapshot[] = [];
  for (const s of settled) {
    if (s.status === "fulfilled" && s.value) out.push(s.value);
  }
  return out;
}
