// ミラー画像の候補選択と表示まわりの純粋関数
import type { ImgCandidate, MirrorHit, Slot } from "./types";

/** 表示優先度: danbooru が一番収録が大きいので最優先 */
export const SITE_ORDER = [
  "danbooru",
  "gelbooru",
  "yande.re",
  "konachan",
  "sakugabooru",
  "e621",
  "anime-pictures",
  "safebooru",
  "xbooru",
  "tbib",
  "zombooru",
  "hypnohub",
  "testbooru",
  "aibooru",
  "mobius",
];

export function candidates(r: Slot): ImgCandidate[] {
  const sorted = [...r.mirrors].sort((a, b) => SITE_ORDER.indexOf(a.site) - SITE_ORDER.indexOf(b.site));
  // sample/フル画像を持つ候補を先に、プレビューのみの候補を後ろに
  const full = sorted.filter((m) => m.sampleUrl ?? m.fileUrl);
  const preview = sorted.filter((m) => !(m.sampleUrl ?? m.fileUrl) && m.thumbUrl);
  return [
    ...full.map((m) => ({ site: m.site, postUrl: m.postUrl, url: m.sampleUrl ?? m.fileUrl ?? "", width: m.width, height: m.height })),
    ...preview.map((m) => ({ site: m.site, postUrl: m.postUrl, url: m.thumbUrl ?? "", width: m.width, height: m.height })),
  ].filter((c) => c.url);
}

/** 埋め込み可能な画像を持たないヒット (danbooru等: 匿名APIでは画像URLを返さない) */
export function linkOnly(r: Slot): MirrorHit[] {
  const embeddable = new Set(candidates(r).map((c) => c.postUrl));
  return r.mirrors.filter((m) => !embeddable.has(m.postUrl));
}

export function currentImg(r: Slot): ImgCandidate | null {
  const cs = candidates(r);
  return cs.length ? cs[Math.min(r.imgIdx, cs.length - 1)] : null;
}

// gelbooru等のReferer検査を回避するため画像は同一オリジンのプロキシ経由で読む
export function imgProxy(u: string): string {
  return "/api/img?url=" + encodeURIComponent(u);
}

/** 読み込み失敗 → 次の候補へ (danbooru の gold限定画像など) */
export function onImgError(r: Slot) {
  r.loadedUrl = null;
  if (r.imgIdx < candidates(r).length - 1) r.imgIdx++;
}

/** tinyなプレースホルダー画像 (gold判定用のダミー等) もスキップ */
export function onImgLoad(e: Event, r: Slot) {
  const img = e.target as HTMLImageElement;
  const w = img.naturalWidth;
  if (w && w < 120 && r.imgIdx < candidates(r).length - 1) {
    r.imgIdx++;
    return;
  }
  r.loadedUrl = currentImg(r)?.url ?? null;
}

/** アスペクト比が分かる画像は先に比率を確定してレイアウト跳びを防ぐ (lolidbのFeedCardと同様) */
export function shotStyle(r: Slot): Record<string, string> | undefined {
  const c = currentImg(r);
  if (!c?.width || !c?.height) return undefined;
  return { aspectRatio: `${c.width} / ${c.height}` };
}