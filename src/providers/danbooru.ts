// Danbooru および Danbooru クローン (testbooru/aibooru等) の投稿検索。
// pixiv:<id> は pixiv_id フィールド (ソースURLから抽出) の完全一致

import { httpSource, toMs } from "./pximg";
import type { MirrorHit } from "./types";

const UA = "pixivback/0.1 (dead pixiv recovery)";

// 任意の認証 (設定すればレート制限が緩和される)。無くても動く
function danbooruAuth(): string | null {
  const login = process.env.DANBOORU_LOGIN;
  const key = process.env.DANBOORU_API_KEY;
  if (!login || !key) return null;
  return `Basic ${Buffer.from(`${login}:${key}`).toString("base64")}`;
}

function danbooruHeaders(): Record<string, string> {
  const auth = danbooruAuth();
  return auth ? { "User-Agent": UA, Authorization: auth } : { "User-Agent": UA };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface DanbooruPost {
  id: number;
  created_at?: string;
  image_width?: number;
  image_height?: number;
  file_url?: string;
  large_file_url?: string;
  preview_file_url?: string;
  media_asset?: { md5?: string } | null;
  tag_string_artist?: string;
  source?: string;
}

/** Danbooru系API (posts.json) を話すサイト用のプロバイダを作る */
export function danbooruProvider(site: string, base: string) {
  async function search(tags: string, attempt = 0): Promise<DanbooruPost[]> {
    const url = `${base}/posts.json?tags=${encodeURIComponent(tags)}&limit=20&only=id,file_url,large_file_url,preview_file_url,media_asset,image_width,image_height,tag_string_artist,source,created_at`;
    const res = await fetch(url, {
      headers: danbooruHeaders(),
      signal: AbortSignal.timeout(60_000),
    });
    if (res.status === 429) {
      if (attempt >= 2) throw new Error(`HTTP 429 (retry limit)`);
      await sleep(5000);
      return search(tags, attempt + 1);
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const posts = (await res.json()) as DanbooruPost[];
    return Array.isArray(posts) ? posts : [];
  }

  const toHit = (p: DanbooruPost): MirrorHit => ({
    site,
    postUrl: `${base}/posts/${p.id}`,
    fileUrl: p.file_url ?? null,
    sampleUrl: p.large_file_url ?? p.file_url ?? null,
    thumbUrl: p.preview_file_url ?? p.large_file_url ?? null,
    md5: p.media_asset?.md5 ?? null,
    width: p.image_width ?? null,
    height: p.image_height ?? null,
    artist: p.tag_string_artist?.split(" ")[0] ?? null,
    sourceUrl: httpSource(p.source),
    createdAt: toMs(p.created_at),
  });

  return {
    /** pixiv 作品IDで検索 */
    byPixivId: (pixivId: string) => search(`pixiv:${pixivId}`).then((ps) => ps.map(toHit)),
    /** 画像md5で検索 (他サイトのヒットから同一画像を引くクロス検索) */
    byMd5: (md5: string) => search(`md5:${md5}`).then((ps) => ps.map(toHit)),
  };
}

const danbooru = danbooruProvider("danbooru", "https://danbooru.donmai.us");

/** 作者タグの投稿から出典pixiv作品IDを集める。
 *  artists.json のタグ検索は匿名だとレート制限が極端に厳しいため、投稿検索 (制限が緩い) 経由で作者を解決するのに使う */
export async function danbooruArtistPixivIds(tag: string, limit = 5): Promise<string[]> {
  const url = `https://danbooru.donmai.us/posts.json?tags=${encodeURIComponent(tag)}&limit=20&only=source`;
  const res = await fetch(url, {
    headers: danbooruHeaders(),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const posts = (await res.json()) as Array<{ source?: string }>;
  if (!Array.isArray(posts)) return [];
  const ids = new Set<string>();
  for (const p of posts) {
    const m = /pixiv\.net(?:\/[a-zA-Z-]+)?\/artworks\/(\d+)/.exec(p.source ?? "");
    if (m?.[1]) ids.add(m[1]);
    if (ids.size >= limit) break;
  }
  return [...ids];
}

/** pixiv 作品IDで検索 */
export async function danbooruByPixivId(pixivId: string): Promise<MirrorHit[]> {
  return danbooru.byPixivId(pixivId);
}

/** 画像md5で検索 (他サイトのヒットから同一画像を引くクロス検索) */
export async function danbooruByMd5(md5: string): Promise<MirrorHit[]> {
  return danbooru.byMd5(md5);
}

export interface DanbooruArtistInfo {
  name: string;
  otherNames: string[];
  urls: string[];
}

/** danbooru の artist entry (別名義・外部プロフィールURL一覧) を引く */
interface DanbooruArtistEntry {
  name?: string;
  other_names?: string[];
  urls?: Array<{ url?: string; is_active?: boolean }>;
}

function toArtistInfo(tag: string, entry: DanbooruArtistEntry): DanbooruArtistInfo {
  return {
    name: entry.name ?? tag,
    otherNames: entry.other_names ?? [],
    urls: (() => {
      const pairs = (entry.urls ?? []).filter(
        (u): u is { url: string; is_active?: boolean } => !!u.url,
      );
      const active = pairs.filter((u) => u.is_active !== false).map((u) => u.url);
      // 非アクティブなURLも後方に残す (非公開化したpixivアカウント等でも正しい作者ページのままのため)
      return [...active, ...pairs.filter((u) => u.is_active === false).map((u) => u.url)];
    })(),
  };
}

/** artist ID直指定で取得 (このエンドポイントは匿名でもレート制限が緩い) */
async function danbooruArtistById(id: string): Promise<DanbooruArtistEntry | null> {
  const res = await fetch(
    `https://danbooru.donmai.us/artists/${id}.json?only=name,other_names,urls`,
    {
      headers: danbooruHeaders(),
      signal: AbortSignal.timeout(20_000),
    },
  );
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as DanbooruArtistEntry;
}

/** 作者タグからartist entryを取得。
 *  artists.json のタグ検索は匿名だとレート制限が極端に厳しい (ほぼ常に429) ため、
 *  投稿一覧HTMLのアーティストリンク → artist ID直指定の経路をメインにする */
export async function danbooruArtistInfo(tag: string): Promise<DanbooruArtistInfo | null> {
  const bare = tag
    .replace(/\(.*\)$/, "")
    .trim()
    .toLowerCase();
  // 1) 投稿一覧HTMLからアーティストページのIDを抽出
  try {
    const htmlRes = await fetch(
      `https://danbooru.donmai.us/posts?tags=${encodeURIComponent(tag)}&limit=5`,
      {
        headers: danbooruHeaders(),
        signal: AbortSignal.timeout(20_000),
      },
    );
    if (htmlRes.ok) {
      const html = await htmlRes.text();
      const ids = [...new Set([...html.matchAll(/\/artists\/(\d+)/g)].map((m) => m[1]))].slice(
        0,
        3,
      );
      for (const id of ids) {
        const entry = await danbooruArtistById(id);
        if (!entry) continue;
        const matched =
          entry.name?.toLowerCase() === bare ||
          entry.other_names?.some((n) => n.toLowerCase() === tag.toLowerCase());
        if (matched) return toArtistInfo(tag, entry);
      }
    }
  } catch {
    // HTML経由が失敗したらフォールバックへ
  }
  // 2) フォールバック: artists.json のタグ検索 (レート制限で429になりうる)
  const url = `https://danbooru.donmai.us/artists.json?search[name]=${encodeURIComponent(tag)}&only=name,other_names,urls`;
  const res = await fetch(url, {
    headers: danbooruHeaders(),
    signal: AbortSignal.timeout(20_000),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const entries = (await res.json()) as DanbooruArtistEntry[];
  if (!Array.isArray(entries) || !entries[0]) return null;
  const entry = entries.find((e) => e.name?.toLowerCase() === tag.toLowerCase()) ?? entries[0];
  return toArtistInfo(tag, entry);
}
