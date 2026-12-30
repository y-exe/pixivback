// moebooru 系 (yande.re / konachan.net / sakugabooru) の投稿検索。
// source:*<id>* ワイルドカードと md5: が使える

import { pixivIdFromSource } from "../pixiv";
import { httpSource, toMs } from "./pximg";
import type { MirrorHit } from "./types";

const UA = "pixivback/0.1 (dead pixiv recovery)";

interface MoebooruPost {
  id: number;
  created_at?: number;
  md5?: string;
  file_url?: string;
  sample_url?: string;
  preview_url?: string;
  width?: number;
  height?: number;
  author?: string;
  source?: string;
}

async function search(base: string, tags: string): Promise<MoebooruPost[]> {
  const res = await fetch(`${base}/post.json?limit=20&tags=${encodeURIComponent(tags)}`, {
    headers: { "User-Agent": UA },
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const posts = (await res.json()) as MoebooruPost[];
  return Array.isArray(posts) ? posts : [];
}

/** 1サイト分の検索関数を作る */
export function moebooruProvider(site: string, base: string) {
  const toHit = (p: MoebooruPost): MirrorHit => ({
    site,
    postUrl: `${base}/post/show/${p.id}`,
    fileUrl: p.file_url ?? null,
    sampleUrl: p.sample_url ?? p.file_url ?? null,
    thumbUrl: p.preview_url ?? null,
    md5: p.md5 ?? null,
    width: p.width ?? null,
    height: p.height ?? null,
    artist: p.author ?? null,
    sourceUrl: httpSource(p.source),
    createdAt: toMs(p.created_at),
  });
  return {
    byPixivId: (pixivId: string) =>
      search(base, `source:*${pixivId}*`).then((ps) =>
        ps.filter((p) => pixivIdFromSource(p.source) === pixivId).map(toHit),
      ),
    byMd5: (md5: string) => search(base, `md5:${md5}`).then((ps) => ps.map(toHit)),
  };
}
