// ミラー検索プロバイダの共通型
export interface MirrorHit {
  site: string;
  /** 投稿ページURL */
  postUrl: string;
  /** 元画像URL (無いサイト・匿名では取れない場合 null) */
  fileUrl: string | null;
  /** 表示用の中解像度画像URL (sample版)。無いサイトは null */
  sampleUrl: string | null;
  /** サムネイルURL */
  thumbUrl: string | null;
  /** 画像ハッシュ。md5クロス検索に使う */
  md5: string | null;
  /** 画像サイズ (プレースホルダーのアスペクト比に使う)。不明なら null */
  width: number | null;
  height: number | null;
  /** 作者名 (tag_string_artist 等から)。取れないサイトは null */
  artist: string | null;
  /** 出典元URL (元のpixivページ等)。取れないサイトは null */
  sourceUrl: string | null;
  /** 投稿日時 (unix ms)。取れないサイトは null */
  createdAt: number | null;
}

export interface WaybackSnapshot {
  url: string;
  timestamp: string;
}

export interface RecoveryResult {
  pixivId: string;
  /** booru系の検索結果 (pixivID検索 + md5クロス検索) */
  mirrors: MirrorHit[];
  /** Wayback Machine のスナップショット */
  wayback: WaybackSnapshot[];
  /** スキップ・失敗したプロバイダの理由 */
  errors: string[];
}
