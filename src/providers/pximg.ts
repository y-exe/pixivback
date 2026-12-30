// 出典URLの共通処理。pximg (pixiv CDN) の直リンクはpixiv作品ページに正規化する
const PIXIV_IMG = /^https?:\/\/i\.pximg\.net\/.*\/(\d+)(?:_p\d+)?\.(?:jpg|jpeg|png|gif|webp)$/;

/** 出典URL候補を検証・正規化。http(s)でなければnull */
export function httpSource(s?: string): string | null {
  if (!s || !/^https?:\/\//.test(s)) return null;
  const m = s.match(PIXIV_IMG);
  return m ? `https://www.pixiv.net/artworks/${m[1]}` : s;
}

/** 各サイトの日時表記 (ISO / unix秒 / 秒数文字列) を unix ms に正規化。失敗は null */
export function toMs(v: unknown): number | null {
  if (v == null || v === "") return null;
  if (typeof v === "number" && Number.isFinite(v)) return v > 1e12 ? v : v * 1000;
  if (typeof v === "string") {
    if (/^\d+$/.test(v)) {
      const n = Number(v);
      return n > 1e12 ? n : n * 1000;
    }
    const t = Date.parse(v);
    return Number.isFinite(t) ? t : null;
  }
  return null;
}
