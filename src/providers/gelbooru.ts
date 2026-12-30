// Gelbooru 0.2 API (dapi) の投稿検索。pixiv_id のメタタグ検索は刺さらないため
// source:*<id>* ワイルドカードを使う。gelbooru.com 本家のクローン (safebooru等) でも共通。
// ワイルドカードは数字の部分一致なので、ヒットした投稿は pixivIdFromSource で完全一致確認する

import { pixivIdFromSource } from "../pixiv";
import { httpSource, toMs } from "./pximg";
import type { MirrorHit } from "./types";

const UA = "pixivback/0.1 (dead pixiv recovery)";

interface GelbooruPost {
  id: string | number;
  created?: number;
  created_at?: string;
  md5?: string;
  file_url?: string;
  sample_url?: string;
  preview_url?: string;
  width?: number;
  height?: number;
  source?: string;
}

/** .env の Gelbooru 認証 (無料アカウント)。本家のみ使用。未設定は匿名で叩く (401の可能性) */
function creds(): Record<string, string> {
  const userId = process.env.GELBOORU_USER_ID?.trim();
  const apiKey = process.env.GELBOORU_API_KEY?.trim();
  return userId && apiKey ? { user_id: userId, api_key: apiKey } : {};
}

/** dapi (index.php?page=dapi) を話すサイト用のプロバイダを作る */
export function gelbooruApiProvider(site: string, base: string, withCreds = false) {
  async function search(tags: string): Promise<GelbooruPost[] | null> {
    const q = new URLSearchParams({
      page: "dapi",
      s: "post",
      q: "index",
      json: "1",
      limit: "20",
      tags,
      ...(withCreds ? creds() : {}),
    });
    const res = await fetch(`${base}/index.php?${q}`, {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(60_000),
    });
    if (res.status === 401 || res.status === 403) return null; // 認証エラー
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as { post?: GelbooruPost[] } | GelbooruPost[] | null;
    // 本家は {post:[...]}、クローンの多くは素の配列
    if (Array.isArray(json)) return json;
    return Array.isArray(json?.post) ? json.post : [];
  }

  const toHit = (p: GelbooruPost): MirrorHit | null => {
    if (p.id === undefined) return null;
    return {
      site,
      postUrl: `${base}?page=post&s=view&id=${p.id}`,
      fileUrl: p.file_url ?? null,
      sampleUrl: p.sample_url ?? p.file_url ?? null,
      thumbUrl: p.preview_url ?? null,
      md5: p.md5 ?? null,
      width: p.width ?? null,
      height: p.height ?? null,
      artist: null, // 作者タグは分離されていないので出さない
      sourceUrl: httpSource(p.source),
      // 本家はcreated (unix秒)、クローンの多くはcreated_at (文字列)
      createdAt: p.created ? toMs(p.created) : toMs(p.created_at),
    };
  };

  const map = (ps: GelbooruPost[] | null) => ps?.map(toHit).filter((h) => h !== null) ?? null;
  return {
    /** pixiv 作品IDで検索。認証エラーは null */
    byPixivId: (pixivId: string) =>
      search(`source:*${pixivId}*`).then((ps) =>
        map(ps?.filter((p) => pixivIdFromSource(p.source) === pixivId) ?? null),
      ),
    /** 画像md5で検索 */
    byMd5: (md5: string) => search(`md5:${md5}`).then(map),
  };
}

const gelbooru = gelbooruApiProvider("gelbooru", "https://gelbooru.com", true);

/** pixiv 作品IDで検索。認証エラーは null */
export async function gelbooruByPixivId(pixivId: string): Promise<MirrorHit[] | null> {
  return gelbooru.byPixivId(pixivId);
}

/** 画像md5で検索 */
export async function gelbooruByMd5(md5: string): Promise<MirrorHit[] | null> {
  return gelbooru.byMd5(md5);
}
