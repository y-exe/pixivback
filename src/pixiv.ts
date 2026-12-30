// pixiv Web (ajax) クライアント。PHPSESSID は .env (Bun が自動読み込み) の PIXIV_PHPSESSID を使う
const BASE = "https://www.pixiv.net";
const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class PixivError extends Error {}

function cookie(): string | null {
  return process.env.PIXIV_PHPSESSID ?? null;
}

/** ログイン状態で ajax 呼び出し。429 は 2 回までリトライ */
async function ajax(path: string, params?: Record<string, string>, attempt = 0): Promise<unknown> {
  const sid = await cookie();
  if (!sid) throw new PixivError("PHPSESSID が見つかりません (.env の PIXIV_PHPSESSID)");
  const url = new URL(BASE + path);
  for (const [k, v] of Object.entries(params ?? {})) url.searchParams.set(k, v);
  const res = await fetch(url, {
    headers: {
      "User-Agent": BROWSER_UA,
      Referer: "https://www.pixiv.net/",
      Accept: "application/json",
      Cookie: `PHPSESSID=${sid}`,
    },
    signal: AbortSignal.timeout(60_000),
  });
  if (res.status === 429) {
    if (attempt >= 2) throw new PixivError("pixiv 429 (retry limit)");
    await sleep(5000);
    return ajax(path, params, attempt + 1);
  }
  if (!res.ok) throw new PixivError(`pixiv ${res.status}: ${path}`);
  const json = (await res.json()) as { error?: boolean; message?: string; body?: unknown };
  if (json.error) throw new PixivError(`pixiv error: ${json.message || path}`);
  return json.body;
}

/** ブックマーク一覧の1ページ分のエントリ */
export interface BookmarkWork {
  id: string;
  title: string;
  userName: string;
  userId: string | number;
  /** サムネイルURL。削除済み・非公開は s.pximg.net/common/images/ のプレースホルダーになる */
  url: string;
}

export interface BookmarkPage {
  /** ブックマーク総数 (全ページ合計) */
  total: number;
  works: BookmarkWork[];
}

/** ユーザーの公開ブックマーク一覧の page ページ目 (1始まり、48件/ページ) */
export async function bookmarksPage(userId: string, page: number): Promise<BookmarkPage> {
  const offset = (page - 1) * 48;
  const body = (await ajax(`/ajax/user/${userId}/illusts/bookmarks`, {
    tag: "",
    offset: String(offset),
    limit: "48",
    rest: "show",
    lang: "ja",
  })) as { total?: number; works?: BookmarkWork[] };
  return { total: body.total ?? 0, works: body.works ?? [] };
}

/**
 * 削除済みまたは非公開 (削除・マイピク限定等で閲覧できない作品) のプレースホルダーか。
 * pixiv は閲覧できない作品をタイトル/作者 "-----"・作者ID 0・共通プレースホルダー画像で返す
 */
export function isDead(w: BookmarkWork): boolean {
  return String(w.userId) === "0" || w.title === "-----" || w.url.includes("/common/images/");
}

/** ブックマーク一覧ページのURLを userId とページ番号に分解する (p 省略時は1)。他のクエリ (?rest=show&mode=all 等) は無視 */
export function parseBookmarkUrl(u: string): { userId: string; page: number } | null {
  const trimmed = u.trim();
  const m = /^https?:\/\/www\.pixiv\.net\/users\/(\d+)\/bookmarks\/artworks\/?(?:[?#].*)?$/.exec(
    trimmed,
  );
  if (!m) return null;
  let page = 1;
  try {
    const p = new URL(trimmed).searchParams.get("p");
    if (p && /^\d+$/.test(p)) page = Math.min(Number(p), 10_000);
  } catch {
    // URLパースに失敗したら page 1 のまま
  }
  return { userId: m[1], page };
}

/** 作品単体ページのURL (https://www.pixiv.net/artworks/<id>。/en/ 等の言語プレフィックスも可) */
export function parseArtworkUrl(u: string): { pixivId: string } | null {
  const m = /^https?:\/\/www\.pixiv\.net(?:\/[a-zA-Z-]+)?\/artworks\/(\d+)\/?(?:[?#].*)?$/.exec(
    u.trim(),
  );
  return m ? { pixivId: m[1] } : null;
}
/** booru等のsource欄に書かれたURLからpixiv作品IDを厳密に取り出す。
 * source:*<id>* 検索は数字の部分一致 (twitterのステータスID等と誤マッチ) なので、
 * 取得した投稿の検証にはこちらの完全一致を使う */
export function pixivIdFromSource(u: string | null | undefined): string | null {
  const s = u?.trim();
  if (!s) return null;
  const direct = parseArtworkUrl(s);
  if (direct) return direct.pixivId;
  try {
    const url = new URL(s);
    if (
      (url.hostname === "pixiv.net" || url.hostname.endsWith(".pixiv.net")) &&
      url.pathname === "/member_illust.php"
    ) {
      return url.searchParams.get("illust_id");
    }
  } catch {
    // URLとして解釈できない文字列
  }
  return null;
}
