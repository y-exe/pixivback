// 死んだ pixiv 作品IDの復旧: booru系pixivID検索 → md5クロス検索 (並列) + Wayback (最初から並列)
// 各プロバイダの完了時点でイベントとして通知する (ストリーミング表示用)

import { animePicturesByMd5, animePicturesByPixivId } from "./anime-pictures";
import { danbooruByMd5, danbooruByPixivId, danbooruProvider } from "./danbooru";
import { e621ByMd5, e621ByPixivId } from "./e621";
import { gelbooruApiProvider, gelbooruByMd5, gelbooruByPixivId } from "./gelbooru";
import { moebooruProvider } from "./moebooru";
import { philomenaProvider } from "./philomena";
import { pxreByPixivId } from "./pxre";
import type { MirrorHit, RecoveryResult, WaybackSnapshot } from "./types";
import { waybackPixivArtwork } from "./wayback";

const yandere = moebooruProvider("yande.re", "https://yande.re");
const konachan = moebooruProvider("konachan", "https://konachan.net");
const sakugabooru = moebooruProvider("sakugabooru", "https://sakugabooru.com");

// gelbooru 0.2 クローン (dapi)。匿名で使えるサイトのみ (生存確認済み)
const safebooru = gelbooruApiProvider("safebooru", "https://safebooru.org");
const xbooru = gelbooruApiProvider("xbooru", "https://xbooru.com");
const tbib = gelbooruApiProvider("tbib", "https://tbib.org");
const hypnohub = gelbooruApiProvider("hypnohub", "https://hypnohub.net");
// danbooru クローン (posts.json)
const testbooru = danbooruProvider("testbooru", "https://testbooru.donmai.us");
const aibooru = danbooruProvider("aibooru", "https://aibooru.online");
// philomena 系
const mobius = philomenaProvider("mobius", "https://art.mobius.social");

interface Provider {
  site: string;
  byPixivId: (pixivId: string) => Promise<MirrorHit[] | null>;
  byMd5: (md5: string) => Promise<MirrorHit[] | null>;
}

const providers: Provider[] = [
  { site: "danbooru", byPixivId: danbooruByPixivId, byMd5: danbooruByMd5 },
  { site: "gelbooru", byPixivId: gelbooruByPixivId, byMd5: gelbooruByMd5 },
  { site: "yande.re", byPixivId: yandere.byPixivId, byMd5: yandere.byMd5 },
  { site: "konachan", byPixivId: konachan.byPixivId, byMd5: konachan.byMd5 },
  { site: "sakugabooru", byPixivId: sakugabooru.byPixivId, byMd5: sakugabooru.byMd5 },
  { site: "e621", byPixivId: e621ByPixivId, byMd5: e621ByMd5 },
  { site: "anime-pictures", byPixivId: animePicturesByPixivId, byMd5: animePicturesByMd5 },
  { site: "safebooru", byPixivId: safebooru.byPixivId, byMd5: safebooru.byMd5 },
  { site: "xbooru", byPixivId: xbooru.byPixivId, byMd5: xbooru.byMd5 },
  { site: "tbib", byPixivId: tbib.byPixivId, byMd5: tbib.byMd5 },
  { site: "hypnohub", byPixivId: hypnohub.byPixivId, byMd5: hypnohub.byMd5 },
  { site: "testbooru", byPixivId: testbooru.byPixivId, byMd5: testbooru.byMd5 },
  { site: "aibooru", byPixivId: aibooru.byPixivId, byMd5: aibooru.byMd5 },
  { site: "mobius", byPixivId: mobius.byPixivId, byMd5: mobius.byMd5 },
  // ID直結の画像プロキシ。booru系が不発でも削除済み作品から画像が出ることがある
  { site: "pixiv.re", byPixivId: pxreByPixivId, byMd5: async () => [] },
];

/** 1度の復旧でmd5クロス検索に使う画像ハッシュの上限 */
const MAX_MD5 = 3;

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** エラー表示の整形。生の英文 (ECONNREFUSED 等) はそのまま出さず日本語に寄せる */
function friendlyErr(e: unknown): string {
  const m = errText(e);
  if (/ECONNREFUSED|Unable to connect|ECONNRESET|ENOTFOUND|getaddrinfo|EAI_AGAIN/i.test(m)) {
    return "接続できませんでした (サイトがダウンしているか、アクセスできない可能性)";
  }
  return m;
}

/** 1サイトあたりの応答待ち上限。遅いサイトで全体の「検索完了」が引っ張られないようにする */
const SITE_TIMEOUT = 25_000;

/** 上流サイトの応答を上限時間で打ち切る (タイマーは結果確定時に解放する) */
function withCap<T>(p: Promise<T>): Promise<T> {
  let t!: ReturnType<typeof setTimeout>;
  const cap = new Promise<never>((_, reject) => {
    t = setTimeout(
      () => reject(new Error(`応答タイムアウト (${SITE_TIMEOUT / 1000}秒)`)),
      SITE_TIMEOUT,
    );
  });
  return Promise.race([p, cap]).finally(() => clearTimeout(t));
}

/** 上流API由来のURLを安全化。http(s) 以外 (javascript: 等の注入) は null にする */
function httpUrl(u: string | null | undefined): string | null {
  return u && /^https?:\/\//i.test(u) ? u : null;
}

/** 上流APIの応答をそのまま信用しない。URLと数値を検証してからフロントへ渡す */
function sanitizeHit(h: MirrorHit): MirrorHit | null {
  const postUrl = httpUrl(h.postUrl);
  if (!postUrl) return null;
  const size = (v: number | null) =>
    typeof v === "number" && Number.isFinite(v) && v > 0 && v < 10_000_000 ? v : null;
  return {
    ...h,
    postUrl,
    fileUrl: httpUrl(h.fileUrl),
    sampleUrl: httpUrl(h.sampleUrl),
    thumbUrl: httpUrl(h.thumbUrl),
    sourceUrl: httpUrl(h.sourceUrl),
    width: size(h.width),
    height: size(h.height),
  };
}

export interface RecoverEvents {
  /** 投稿が見つかるたび (サイト完了順) */
  onHit?: (hit: MirrorHit) => void;
  onWayback?: (snapshots: WaybackSnapshot[]) => void;
  /** 全段完了 (errors は最終的なエラー一覧) */
  onDone?: (errors: string[]) => void;
}

export interface RecoverOptions {
  /** false で Wayback の完了を待たない (Web 経路用。フロントは wayback イベントを未使用) */
  waitWayback?: boolean;
}

export async function recoverPixivStream(
  pixivId: string,
  events: RecoverEvents,
  opts: RecoverOptions = {},
): Promise<void> {
  const waitWayback = opts.waitWayback !== false;
  const errors: string[] = [];
  const hits: MirrorHit[] = [];
  const seenUrls = new Set<string>();
  const emitHit = (raw: MirrorHit) => {
    const h = sanitizeHit(raw);
    if (!h || seenUrls.has(h.postUrl)) return;
    seenUrls.add(h.postUrl);
    hits.push(h);
    events.onHit?.(h);
  };

  const md5s: string[] = [];
  const seenMd5 = new Set<string>();
  // 段1でヒットしたサイトはmd5クロス検索しない (同一画像を引く意味がないため)
  const hitSites = new Set<string>();
  // 段1で失敗したサイト (エラー行の重複を避けるために段2では黙って再試行する)
  const stage1Failed = new Set<string>();

  // 段2: md5クロス検索。md5が判明した時点で段1の完了を待たずに先行開始する
  // (最も遅いサイトの完了を待つとdoneがその分だけ遅くなるため)。
  // 開始時点でヒット済みのサイトだけ除外し、後発ヒットの重複は emitHit が排除する
  type CrossResult = PromiseSettledResult<{
    p: Provider;
    results: PromiseSettledResult<MirrorHit[] | null>[];
  }>[];
  let crossPromise: Promise<CrossResult> | null = null;
  let crossTimer: ReturnType<typeof setTimeout> | null = null;
  const startCross = () => {
    if (crossPromise) return;
    const list = md5s.slice();
    const crossSites = providers.filter((p) => !hitSites.has(p.site));
    crossPromise = Promise.allSettled(
      crossSites.map(async (p) => ({
        p,
        results: await Promise.allSettled(list.map((md5) => withCap(p.byMd5(md5)))),
      })),
    );
  };

  // pixivID検索: 各サイトの完了時点でヒットを通知する (全サイト待ちではない)
  const stage1Jobs = providers.map(async (p) => {
    try {
      const siteHits = await withCap(p.byPixivId(pixivId));
      if (siteHits === null) {
        errors.push(`${p.site}: 認証エラー (スキップ)`);
        return;
      }
      if (siteHits.length) hitSites.add(p.site);
      for (const h of siteHits) {
        emitHit(h);
        if (
          h.md5 &&
          /^[0-9a-f]{32}$/i.test(h.md5) &&
          !seenMd5.has(h.md5) &&
          md5s.length < MAX_MD5
        ) {
          seenMd5.add(h.md5);
          md5s.push(h.md5);
          if (!crossPromise && crossTimer === null) {
            crossTimer = setTimeout(() => {
              crossTimer = null;
              startCross();
            }, 250);
          }
        }
      }
    } catch (e) {
      stage1Failed.add(p.site);
      errors.push(`${p.site}: ${friendlyErr(e)}`);
    }
  });

  // Wayback も並列で走らせる
  const waybackJob = withCap(waybackPixivArtwork(pixivId))
    .then((snapshots) => {
      if (snapshots.length) events.onWayback?.(snapshots);
    })
    .catch((e) => {
      errors.push(`wayback: ${friendlyErr(e)}`);
    });

  // 段1完了時にまだクロス検索が始まっていなければ開始し、その完了も待つ
  const stage2 = Promise.all(stage1Jobs).then(async () => {
    if (crossTimer !== null) {
      clearTimeout(crossTimer);
      crossTimer = null;
    }
    startCross();
    const cross = await crossPromise;
    if (!cross) return;
    // エラーはサイト単位で1行にまとめる
    for (const s of cross) {
      if (s.status !== "fulfilled") continue;
      let firstErr: string | null = null;
      for (const r of s.value.results) {
        if (r.status === "fulfilled" && r.value !== null) {
          for (const h of r.value) emitHit(h);
        } else if (r.status === "rejected" && firstErr === null) {
          firstErr = friendlyErr(r.reason);
        }
      }
      if (firstErr !== null && !stage1Failed.has(s.value.p.site)) {
        errors.push(`${s.value.p.site} (md5検索): ${firstErr}`);
      }
    }
  });

  // wayback は Web 経路では done を引き延ばすだけなので待たない (CLI系は従来通り待つ)
  const waits: Promise<unknown>[] = [stage2];
  if (waitWayback) waits.push(waybackJob);
  await Promise.allSettled(waits);

  events.onDone?.(errors);
}

/** まとめて結果が欲しいとき (CLI等) 用の従来インターフェース */
export async function recoverPixiv(pixivId: string): Promise<RecoveryResult> {
  const mirrors: MirrorHit[] = [];
  let wayback: WaybackSnapshot[] = [];
  let errors: string[] = [];
  await recoverPixivStream(pixivId, {
    onHit: (h) => mirrors.push(h),
    onWayback: (s) => (wayback = s),
    onDone: (e) => (errors = e),
  });
  return { pixivId, mirrors, wayback, errors };
}
