// フロントエンド共通の型。サーバー側 (src/providers/types.ts) と似ているが別物 (API経由)
export interface MirrorHit {
  site: string;
  postUrl: string;
  fileUrl: string | null;
  sampleUrl: string | null;
  thumbUrl: string | null;
  /** 画像サイズ (プレースホルダーのアスペクト比に使う)。不明なら null */
  width: number | null;
  height: number | null;
  /** 作者名 (danbooru等のタグから)。取れないサイトは null */
  artist: string | null;
  /** 出典元URL (元のpixivページ等)。取れないサイトは null */
  sourceUrl: string | null;
  /** 投稿日時 (unix ms)。取れないサイトは null */
  createdAt: number | null;
}

export interface CheckResponse {
  mode: "bookmarks" | "artwork";
  url?: string;
  total?: number;
  workCount?: number;
  deadIds?: number[];
  pixivId?: string;
}

/** 削除済み作品1件分の復旧状態 (results の要素) */
export interface Slot {
  pixivId: string;
  done: boolean;
  /** 表示中の画像候補の index (読み込み失敗で次へ進む) */
  imgIdx: number;
  /** 読み込みに成功した候補のURL (フェードイン制御用) */
  loadedUrl: string | null;
  mirrors: MirrorHit[];
  errors: string[];
  /** 10秒経過時の仮失敗表示。その後の検索でヒットしたら解除する */
  fail?: boolean;
}

/** カードに表示できる画像候補 */
export interface ImgCandidate {
  site: string;
  url: string;
  postUrl: string;
  width: number | null;
  height: number | null;
}