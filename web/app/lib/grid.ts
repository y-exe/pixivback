// マソンリーグリッド (lolidbのuseMasonryと同様: 推定高さで最短列へ決定的に配置)
import { candidates } from "./images";
import type { Slot } from "./types";

export const COL_GAP = 14;
export const MAX_CARD = 420;

/** カードの高さ概算 (画像のアスペクト比 + ヘッダ/メタ行の固定分) */
export function estimateHeight(r: Slot, w: number): number {
  const c = candidates(r)[0];
  const a = c?.width && c?.height ? c.width / c.height : 1.4;
  return w / a + 118;
}

/** 結果を「いちばん短い列」へ順に置いた列割り (既存配置は動かさない決定的な方式) */
export function columnsOf(slots: readonly Slot[], cardWidth: number, colCount: number): Slot[][] {
  const heights = new Array<number>(colCount).fill(0);
  const cols: Slot[][] = Array.from({ length: colCount }, () => []);
  slots.forEach((r) => {
    let best = 0;
    for (let c = 1; c < colCount; c++) if ((heights[c] ?? 0) < (heights[best] ?? 0)) best = c;
    cols[best]?.push(r);
    heights[best] = (heights[best] ?? 0) + estimateHeight(r, cardWidth) + COL_GAP;
  });
  return cols;
}