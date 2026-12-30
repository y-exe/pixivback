// philomena 系 (art.mobius.social 等) の投稿検索。source_url:*<id>* ワイルドカードが使える。
// ハッシュはsha512のみでmd5を持たないため、md5クロス検索には使えない

import { pixivIdFromSource } from "../pixiv";
import { httpSource, toMs } from "./pximg";
import type { MirrorHit } from "./types";

const UA = "pixivback/0.1 (dead pixiv recovery)";

interface PhilomenaImage {
  id: number;
  created_at?: string;
  width?: number;
  height?: number;
  representations?: {
    full?: string;
    large?: string;
    thumb?: string;
    thumb_small?: string;
  };
  source_url?: string;
  tags?: string[];
}

async function search(base: string, q: string): Promise<PhilomenaImage[]> {
  const res = await fetch(
    `${base}/api/v1/json/search/images?q=${encodeURIComponent(q)}&per_page=20`,
    {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(60_000),
    },
  );
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = (await res.json()) as { images?: PhilomenaImage[] };
  return Array.isArray(json.images) ? json.images : [];
}

/** philomena 系APIを話すサイト用のプロバイダを作る */
export function philomenaProvider(site: string, base: string) {
  const toHit = (p: PhilomenaImage): MirrorHit => ({
    site,
    postUrl: `${base}/images/${p.id}`,
    fileUrl: p.representations?.full ?? null,
    sampleUrl: p.representations?.large ?? p.representations?.full ?? null,
    thumbUrl: p.representations?.thumb ?? p.representations?.thumb_small ?? null,
    md5: null, // sha512のみ
    width: p.width ?? null,
    height: p.height ?? null,
    artist: null,
    sourceUrl: httpSource(p.source_url),
    createdAt: toMs(p.created_at),
  });
  return {
    byPixivId: (pixivId: string) =>
      search(base, `source_url:*${pixivId}*`).then((ps) =>
        ps.filter((p) => pixivIdFromSource(p.source_url) === pixivId).map(toHit),
      ),
    // md5を持たないためクロス検索は常に空
    byMd5: () => Promise.resolve([] as MirrorHit[]),
  };
}
