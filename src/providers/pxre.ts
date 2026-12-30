// pixiv.re (Pixiv画像代理): IDから画像URLを解決して配信するプロキシ。
// 生存作品に加え、以前解決されたことのある削除済み作品もキャッシュから画像が得られる
// (「This work has been deleted」の404は確定応答なので、それ以上の拡張子試行は無意味)。
import type { MirrorHit } from "./types";

const UA = "pixivback/0.1 (dead pixiv recovery)";

export async function pxreByPixivId(pixivId: string): Promise<MirrorHit[]> {
  let lastStatus = 0;
  for (const ext of ["jpg", "png", "gif"]) {
    const url = `https://pixiv.re/${pixivId}.${ext}`;
    let r: Response;
    try {
      r = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(30_000) });
    } catch (e) {
      throw new Error(`疎通せず (${e instanceof Error ? e.message : String(e)})`);
    }
    // 本体は不要 (ヘッダだけ見る) のですぐ中止
    await r.body?.cancel().catch(() => {});
    lastStatus = r.status;
    if (r.ok && r.headers.get("content-type")?.startsWith("image/")) {
      return [
        {
          site: "pixiv.re",
          postUrl: url,
          fileUrl: url,
          sampleUrl: url,
          thumbUrl: url,
          md5: null,
          width: null,
          height: null,
          artist: null,
          sourceUrl: `https://www.pixiv.net/artworks/${pixivId}`,
          createdAt: null,
        },
      ];
    }
    if (r.status === 404) return [];
  }
  if (lastStatus >= 500) throw new Error(`HTTP ${lastStatus}`);
  return [];
}
