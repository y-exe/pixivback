/** 出典URL / ミラーサイト名からブランド (ロゴ・表示名) を解決する。
 *  ロゴ実ファイルは web/public/logos/ 配下 (lolidbと共通の公式ロゴセット)。
 *  未収録のブランドは null → 呼び出し側で汎用リンクアイコンを出す。 */
export interface Brand {
  key: string;
  label: string;
  /** ロゴファイルのパス。未収録は null */
  src: string | null;
}

const LOGO_EXT: Record<string, string> = {
  x: "svg",
  pixiv: "svg",
  fanbox: "ico",
  danbooru: "svg",
  gelbooru: "webp",
  e621: "svg",
  yande: "ico",
  konachan: "ico",
  sakugabooru: "ico",
  "anime-pictures": "ico",
  safebooru: "ico",
  xbooru: "ico",
  tbib: "ico",
  hypnohub: "ico",
  testbooru: "ico",
  aibooru: "ico",
  mobius: "png",
  "pixiv.re": "ico",
  wayback: "ico",
  rule34: "png",
  bsky: "svg",
  tumblr: "svg",
  deviantart: "svg",
  zerochan: "ico",
};

const LABELS: Record<string, string> = {
  x: "X",
  pixiv: "pixiv",
  fanbox: "pixiv FANBOX",
  danbooru: "Danbooru",
  gelbooru: "Gelbooru",
  e621: "e621",
  yande: "yande.re",
  konachan: "Konachan",
  sakugabooru: "Sakugabooru",
  "anime-pictures": "anime-pictures",
  safebooru: "Safebooru",
  xbooru: "Xbooru",
  tbib: "TBIB",
  hypnohub: "Hypnohub",
  testbooru: "Testbooru",
  aibooru: "AIBooru",
  mobius: "Mobius",
  bsky: "Bluesky",
  tumblr: "Tumblr",
  deviantart: "DeviantArt",
  zerochan: "Zerochan",
  rule34: "Rule34",
  wayback: "Wayback Machine",
  "pixiv.re": "pixiv.re",
};

/** ロゴ実ファイルがあるブランドのみ */
const HOST_RULES: Array<[string, string]> = [
  ["sketch.pixiv.net", "pixiv"],
  ["x.com", "x"],
  ["twitter.com", "x"],
  ["t.co", "x"],
  ["pximg.net", "pixiv"],
  ["pixiv.net", "pixiv"],
  ["fanbox.cc", "fanbox"],
  ["fanbox", "fanbox"],
  ["bsky.app", "bsky"],
  ["tumblr.com", "tumblr"],
  ["deviantart.com", "deviantart"],
  ["wixmp.com", "deviantart"],
  ["danbooru.donmai.us", "danbooru"],
  ["donmai.us", "danbooru"],
  ["gelbooru.com", "gelbooru"],
  ["e621.net", "e621"],
  ["e926.net", "e621"],
  ["yande.re", "yande"],
  ["xbooru.com", "xbooru"],
  ["rule34", "rule34"],
  ["zerochan.net", "zerochan"],
  ["web.archive.org", "wayback"],
  ["archive.org", "wayback"],
];

/** ミラーUIのサイト名 → ブランド */
const SITE_BRANDS: Record<string, string> = {
  danbooru: "danbooru",
  gelbooru: "gelbooru",
  "yande.re": "yande",
  xbooru: "xbooru",
  e621: "e621",
};

function resolveBrand(key: string): Brand {
  const ext = LOGO_EXT[key];
  return {
    key,
    label: LABELS[key] ?? key,
    src: ext ? `/logos/${key}.${ext}` : null,
  };
}

/** URLから出典ブランドを判定。不明は null */
export function brandOfUrl(url: string): Brand | null {
  let host = "";
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
  for (const [suffix, key] of HOST_RULES) {
    if (host === suffix || host.endsWith(`.${suffix}`)) return resolveBrand(key);
  }
  return null;
}

/** 復旧ミラーのサイト名 (danbooru等) からブランドを判定。ロゴ無しサイトは label だけ */
export function brandOfSite(site: string): Brand {
  const key = SITE_BRANDS[site] ?? site;
  return resolveBrand(key);
}

/** ロゴ未収録のサイト用フォールバック: ドメインのfavicon (Googleのfaviconサービス) */
export function faviconOf(host: string): string {
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`;
}