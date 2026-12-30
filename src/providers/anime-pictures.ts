// anime-pictures.net 投稿検索 (api v3、キー不要)
import { toMs } from "./pximg";
import type { MirrorHit } from "./types";

const BASE = "https://api.anime-pictures.net/api/v3";
const UA = "pixivback/0.1 (dead pixiv recovery)";

interface AnimePicturesPost {
  id: number;
  created_at?: number | string;
  md5?: string;
  md5_pixels?: string;
  small_preview?: string;
  medium_preview?: string;
  big_preview?: string;
  width?: number;
  height?: number;
}

async function search(tag: string): Promise<AnimePicturesPost[]> {
  const res = await fetch(`${BASE}/posts?page=0&search_tag=${encodeURIComponent(tag)}`, {
    headers: { "User-Agent": UA },
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = (await res.json()) as { posts?: AnimePicturesPost[] };
  return Array.isArray(json.posts) ? json.posts : [];
}

function toHit(p: AnimePicturesPost): MirrorHit {
  return {
    site: "anime-pictures",
    postUrl: `https://anime-pictures.net/pictures/view_post/${p.id}`,
    fileUrl: null, // 元画像は認証が必要なのでプレビューだけ出す
    sampleUrl: p.big_preview ?? null,
    thumbUrl: p.medium_preview ?? p.small_preview ?? null,
    md5: p.md5 ?? p.md5_pixels ?? null,
    width: p.width ?? null,
    height: p.height ?? null,
    artist: null,
    sourceUrl: null,
    createdAt: toMs(p.created_at),
  };
}

export async function animePicturesByPixivId(pixivId: string): Promise<MirrorHit[]> {
  return (await search(`source:*${pixivId}*`)).map(toHit);
}

export async function animePicturesByMd5(md5: string): Promise<MirrorHit[]> {
  return (await search(`md5:${md5}`)).map(toHit);
}
