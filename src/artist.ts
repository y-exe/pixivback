// 作者プロフィール解決。danbooru の artist entry → 外部プロフィールURL (pixiv / X) から
// 表示名とアイコンを取る。取得元の実装は artist-source.ts、結果はメモリ+ディスクキャッシュ。
import { pixivIllustUser, pixivProfile, xProfile } from "./artist-source";
import { danbooruArtistInfo, danbooruArtistPixivIds } from "./providers/danbooru";

export interface ArtistProfile {
  tag: string;
  /** pixiv / X のプロフィール表示名。取れなければ null */
  displayName: string | null;
  /** アイコンURL。pximg (要プロキシ) の場合あり */
  avatar: string | null;
  /** 作者プロフィールページ (pixivユーザーページ優先) */
  profileUrl: string | null;
  /** pixivユーザーID (解決できた場合)。カードの ID 表示に使う */
  pixivUserId: string | null;
}
const TTL_OK = 7 * 86400e3; // プロフィールが取れた場合の有効期間
const TTL_EMPTY = 1 * 86400e3; // 作者未登録だった場合
const TTL_ERROR = 3 * 60e3; // 上流エラー (429等) の再試行待ち (メモリのみ)
const cache = new Map<string, { profile: ArtistProfile; at: number; error: boolean }>();
const inflight = new Map<string, Promise<ArtistProfile>>();

// 解決済みプロフィールはディスクにも保存し、再起動後も danbooru を叩かない
const DISK_TTL = 30 * 86400e3;
const diskPath = `${import.meta.dir}/../.cache/artist.json`;
let diskLoaded = false;

async function loadDisk(): Promise<void> {
  if (diskLoaded) return;
  diskLoaded = true;
  try {
    const j = (await Bun.file(diskPath).json()) as Record<
      string,
      { profile: ArtistProfile; at: number }
    >;
    const now = Date.now();
    for (const [k, v] of Object.entries(j)) {
      if (now - v.at < DISK_TTL) cache.set(k, { profile: v.profile, at: v.at, error: false });
    }
  } catch {
    // ファイルが無い・壊れている場合は無視
  }
}

async function saveDisk(): Promise<void> {
  const out: Record<string, { profile: ArtistProfile; at: number }> = {};
  for (const [k, v] of cache) {
    if (!v.error && v.profile.avatar) out[k] = { profile: v.profile, at: v.at };
  }
  await Bun.write(diskPath, JSON.stringify(out));
}

// danbooru は同時アクセスで429になるため、解決は直列+最小間隔で処理する。
// 極端な同時アクセスで待ちが無限に伸びるのを防ぐため、深すぎるキューは切り捨てる
const DANBOORU_GAP = 600;
const DANBOORU_MAX_PENDING = 300;
let queue: Promise<unknown> = Promise.resolve();
let pending = 0;
function enqueue<T>(fn: () => Promise<T>): Promise<T> {
  if (pending > DANBOORU_MAX_PENDING) {
    return Promise.reject(new Error("作者解決が混み合っているためスキップ"));
  }
  pending++;
  const p = queue.then(fn, fn) as Promise<T>;
  const gap = new Promise<void>((r) => setTimeout(r, DANBOORU_GAP));
  queue = p.then(
    () => gap,
    () => gap,
  );
  return p.finally(() => {
    pending--;
  }) as Promise<T>;
}

/** 作者タグのdanbooru投稿 → 出典pixiv作品 → 作者のpixivユーザーIDから解決 */
async function fromPosts(tag: string): Promise<ArtistProfile | null> {
  let ids: string[] = [];
  try {
    ids = await danbooruArtistPixivIds(tag);
  } catch {
    return null;
  }
  // 候補の作者ID解決は並列で (手前の候補が削除済みでも待ちが直列に積まれないように)
  const users = await Promise.all(ids.map((id) => pixivIllustUser(id).catch(() => null)));
  for (const u of users) {
    if (!u?.userId) continue;
    const p = await pixivProfile(u.userId);
    if (p?.avatar)
      return {
        tag,
        displayName: p.name || u.userName || null,
        avatar: p.avatar,
        profileUrl: `https://www.pixiv.net/users/${u.userId}`,
        pixivUserId: u.userId,
      };
  }
  return null;
}

async function resolve(tag: string): Promise<ArtistProfile> {
  const empty: ArtistProfile = {
    tag,
    displayName: null,
    avatar: null,
    profileUrl: null,
    pixivUserId: null,
  };
  // メイン: 投稿検索経由 (安定)。出典pixivが取れない場合のみartists.jsonにフォールバック
  const viaPosts = await fromPosts(tag);
  if (viaPosts) return viaPosts;
  const info = await danbooruArtistInfo(tag);
  if (info) {
    const urls = info.urls;
    // pixivユーザーID候補 (users/<id>。fanbox/creator/<id> もpixivユーザーIDと同一)
    const uids = [
      ...urls.map((u) => u.match(/pixiv\.net\/users\/(\d+)/)?.[1] ?? null),
      ...urls.map((u) => u.match(/pixiv\.net\/fanbox\/creator\/(\d+)/)?.[1] ?? null),
    ].filter((x): x is string => x !== null);
    for (const uid of new Set(uids)) {
      const p = await pixivProfile(uid);
      if (p?.avatar)
        return {
          tag,
          displayName: p.name || null,
          avatar: p.avatar,
          profileUrl: `https://www.pixiv.net/users/${uid}`,
          pixivUserId: uid,
        };
    }
    // X のプロフィールURLがあればfxtwitterから (@handleのみ、status・i/user は除く)。
    // 移転・削除もあるので全ハンドルを順に試す
    const handles = [
      ...new Set(
        urls
          .map(
            (u) =>
              /^https?:\/\/(?:x\.com|twitter\.com)\/@?([A-Za-z0-9_]{1,15})\/?$/.exec(u)?.[1] ??
              null,
          )
          .filter((h): h is string => h !== null),
      ),
    ];
    for (const handle of handles) {
      const p = await xProfile(handle.replace(/^@/, ""));
      if (p?.avatar) {
        // _normal は48pxなので大きい版があれば差し替え
        const big = p.avatar.replace(/_normal(\.\w+)$/, "_400x400$1");
        return {
          tag,
          displayName: p.name || null,
          avatar: big,
          profileUrl: `https://x.com/${handle}`,
          pixivUserId: null,
        };
      }
    }
    // pixiv・X両方だめでもdanbooruの別名 (日本語名等) は表示名として使える
    const cjk = info.otherNames.find((n) => /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/.test(n));
    if (cjk) return { tag, displayName: cjk, avatar: null, profileUrl: null, pixivUserId: null };
    return empty;
  }
  return empty;
}

/** 作者タグからプロフィールを解決 (キャッシュ付き)。失敗時は空のプロフィール */
export async function resolveArtist(tag: string): Promise<ArtistProfile> {
  const key = tag.toLowerCase().trim();
  if (!key) return { tag, displayName: null, avatar: null, profileUrl: null, pixivUserId: null };
  await loadDisk();
  const hit = cache.get(key);
  const now = Date.now();
  if (hit) {
    const ttl = hit.error
      ? TTL_ERROR
      : hit.profile.avatar || hit.profile.displayName
        ? TTL_OK
        : TTL_EMPTY;
    if (now - hit.at < ttl) return hit.profile;
  }
  let p = inflight.get(key);
  if (!p) {
    p = enqueue(() => resolve(key)).catch((e) => {
      // 上流エラーは空のプロフィールを短時間だけキャッシュ (429等の連打回避)
      console.error(
        `[artist] resolve failed: ${tag}: ${e instanceof Error ? e.message : String(e)}`,
      );
      return {
        tag,
        displayName: null,
        avatar: null,
        profileUrl: null,
        pixivUserId: null,
        _error: true,
      } as ArtistProfile & { _error?: boolean };
    });
    inflight.set(key, p);
    p.finally(() => inflight.delete(key));
  }
  const profile = await p;
  const err = (profile as ArtistProfile & { _error?: boolean })._error === true;
  cache.set(key, { profile, at: now, error: err });
  if (!err && profile.avatar) await saveDisk().catch(() => {});
  return profile;
}
