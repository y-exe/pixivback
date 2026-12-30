// e621 投稿検索 (pixivソースの収録は薄いが補完として)

import { pixivIdFromSource } from "../pixiv";
import { httpSource, toMs } from "./pximg";
import type { MirrorHit } from "./types";

const BASE = "https://e621.net";
const UA = "pixivback/0.1 (dead pixiv recovery)";

interface E621Post {
  id: number;
  created_at?: string;
  file?: { md5?: string; url?: string; width?: number; height?: number };
  sample?: { url?: string };
  tags?: { artist?: string[] };
  sources?: string[];
}

async function search(tags: string): Promise<E621Post[]> {
  const res = await fetch(`${BASE}/posts.json?limit=20&tags=${encodeURIComponent(tags)}`, {
    headers: { "User-Agent": UA },
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = (await res.json()) as { posts?: E621Post[] };
  return Array.isArray(json.posts) ? json.posts : [];
}

function toHit(p: E621Post): MirrorHit {
  return {
    site: "e621",
    postUrl: `${BASE}/posts/${p.id}`,
    fileUrl: p.file?.url ?? null,
    sampleUrl: p.sample?.url ?? p.file?.url ?? null,
    thumbUrl: p.sample?.url ?? p.file?.url ?? null,
    md5: p.file?.md5 ?? null,
    width: p.file?.width ?? null,
    height: p.file?.height ?? null,
    artist: p.tags?.artist?.[0] ?? null,
    sourceUrl: p.sources?.map(httpSource).find((s) => s !== null) ?? null,
    createdAt: toMs(p.created_at),
  };
}

export async function e621ByPixivId(pixivId: string): Promise<MirrorHit[]> {
  const posts = await search(`source:*${pixivId}*`);
  return posts
    .filter((p) => (p.sources ?? []).some((s) => pixivIdFromSource(s) === pixivId))
    .map(toHit);
}

export async function e621ByMd5(md5: string): Promise<MirrorHit[]> {
  return (await search(`md5:${md5}`)).map(toHit);
}
