// 復旧サイトのAPIサーバー (Hono on Bun)。フロントは Nuxt (web/) のビルド物を配信する

import type { Context } from "hono";
import { Hono } from "hono";
import { serveStatic } from "hono/bun";
import { compress } from "hono/compress";
import { streamSSE } from "hono/streaming";
import { resolveArtist } from "./artist";
import { bookmarksPage, isDead, parseArtworkUrl, parseBookmarkUrl } from "./pixiv";
import { recoverPixivStream } from "./providers";
import { rateLimit } from "./ratelimit";

const app = new Hono();

// --- セキュリティヘッダー (CSPのみオリジンで付与。XCTO/XFO/Referrer/HSTSはVPSのnginxで統一付与) ---
// Nuxtの生成HTMLにはimportmapのインラインscriptがある。'unsafe-inline'を避けるため、
// 生成HTMLからインラインscriptの中身を抽出してsha256ハッシュで許可する
// (ビルドごとに中身が変わるため、初回アクセス時に集計して以降はキャッシュする)。
const STATIC_DIR = "web/.output/public";

async function collectInlineScriptHashes(): Promise<string[]> {
  const hashes = new Set<string>();
  try {
    for (const rel of new Bun.Glob("**/*.html").scanSync({ cwd: STATIC_DIR })) {
      const html = await Bun.file(`${STATIC_DIR}/${rel}`).text();
      for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
        const attrs = m[1] ?? "";
        // 外部読み込みのscriptとJSONペイロード (実行されないデータブロック) は対象外
        if (/\bsrc\s*=/i.test(attrs)) continue;
        if (/type\s*=\s*["']?application\/json/i.test(attrs)) continue;
        hashes.add(
          `'sha256-${new Bun.CryptoHasher("sha256").update(m[2] ?? "").digest("base64")}'`,
        );
      }
    }
  } catch {
    // 生成物が無い環境 (API単体での起動など) ではハッシュ無しで続行
  }
  return [...hashes];
}

let cspCache: Promise<string> | null = null;
function csp(): Promise<string> {
  if (cspCache === null) {
    cspCache = collectInlineScriptHashes().then((hashes) =>
      [
        "default-src 'self'",
        // 画像は基本 /api/img プロキシ経由。例外は未収録サイトのfavicon (Googleのfaviconサービスを直読み)
        "img-src 'self' https://www.google.com",
        "style-src 'self' https://fonts.googleapis.com",
        // Cloudflareが自動注入するWeb Analyticsビーコン (SRI付き) を許可
        `script-src 'self' https://www.googletagmanager.com https://static.cloudflareinsights.com${hashes.length ? ` ${hashes.join(" ")}` : ""}`,
        "connect-src 'self' https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com https://cloudflareinsights.com",
        "font-src 'self' https://fonts.gstatic.com",
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'self'",
        "frame-ancestors 'none'",
      ].join("; "),
    );
  }
  return cspCache;
}

app.use("*", async (c, next) => {
  await next();
  c.header("Content-Security-Policy", await csp());
  // キャッシュ戦略: ハッシュ付き静的資産は長期、HTMLは都度再検証、APIは不可
  const path = c.req.path;
  if (path.startsWith("/_nuxt/")) {
    c.header("Cache-Control", "public, max-age=31536000, immutable");
  } else if (path.startsWith("/api/")) {
    // /api/img はハンドラー内で取得元に応じたキャッシュを設定済み
    if (path !== "/api/img") c.header("Cache-Control", "no-store");
  } else if (path === "/" || path.endsWith(".html")) {
    c.header("Cache-Control", "no-cache");
  } else if (c.res.status === 200) {
    c.header("Cache-Control", "public, max-age=3600");
  }
});

// --- レスポンス圧縮 (text/event-stream は compressible 判定から除外されるためSSEは無圧縮) ---
app.use("*", compress());

// --- /api 共通: 外部オリジン遮断 + IP単位のレート制限 ---
// 単位はリクエスト数/60秒。recover と artist はブックマーク1ページ (48件) ぶん必要なので大きめ
const RATE_LIMITS: Record<string, number> = { check: 10, recover: 120, artist: 60, img: 300 };
const RATE_GLOBAL = 700; // /api 全体の合計上限

type BunServerEnv = { requestIP?: (req: Request) => { address?: string } | null };

/** 接続元IP。本番は Cloudflare 経由のみ到達可 (origin は CF IP 制限) なので CF-Connecting-IP を最優先 */
function clientIP(c: Context): string {
  const cf = c.req.header("cf-connecting-ip");
  if (cf) return cf;
  const env = c.env as BunServerEnv | undefined;
  const addr = env?.requestIP?.(c.req.raw)?.address ?? "";
  if (/^(127\.|::1|::ffff:127\.)/.test(addr)) {
    const parts =
      c.req
        .header("x-forwarded-for")
        ?.split(",")
        .map((s) => s.trim()) ?? [];
    // プロキシは受け取ったXFFに実IPを「追記」するため右端が信頼できる (左端は偽装可能)
    const last = parts[parts.length - 1];
    if (last) return last;
  }
  return addr || "unknown";
}

app.use("/api/*", async (c, next) => {
  // 外部オリジンからのAPI呼び出し (CSRF・他サイトからの利用) を拒否。直アクセス (Origin無し) は通す
  const origin = c.req.header("origin");
  if (origin) {
    let ok = false;
    try {
      ok = new URL(origin).host === c.req.header("host");
    } catch {
      // Originヘッダーが不正な形式なら拒否
    }
    if (!ok) return c.json({ error: "オリジンが許可されていません" }, 403);
  }
  const ip = clientIP(c);
  const route = c.req.path.split("/")[2] ?? "";
  // 全体枠と経路別枠の両方で制限 (check → recover×48 のような連鎖も合計で抑える)
  const results = [
    rateLimit(`all:${ip}`, RATE_GLOBAL, 60_000),
    RATE_LIMITS[route] !== undefined
      ? rateLimit(`${route}:${ip}`, RATE_LIMITS[route], 60_000)
      : { ok: true, retryAfter: 0 },
  ];
  const blocked = results.find((r) => !r.ok);
  if (blocked) {
    c.header("Retry-After", String(blocked.retryAfter));
    return c.json(
      { error: `リクエストが多すぎます。${blocked.retryAfter}秒後にもう一度お試しください` },
      429,
    );
  }
  await next();
});

// ブックマークページの解析のみ (速い)。復旧は /api/recover で個別に
app.get("/api/check", async (c) => {
  const url = (c.req.query("url") ?? "").slice(0, 2048);
  // 作品単体URLならその1件をそのまま復旧対象にする (生死は問わない)
  const artwork = parseArtworkUrl(url);
  if (artwork) return c.json({ mode: "artwork", pixivId: artwork.pixivId });
  const parsed = parseBookmarkUrl(url);
  if (!parsed)
    return c.json(
      {
        error:
          "pixivのURLを指定してください (ブックマーク一覧: https://www.pixiv.net/users/123456/bookmarks/artworks 、作品: https://www.pixiv.net/artworks/123456789)",
      },
      400,
    );
  try {
    const { total, works } = await bookmarksPage(parsed.userId, parsed.page);
    const deadIds = works.filter(isDead).map((w) => w.id);
    return c.json({ mode: "bookmarks", url, total, workCount: works.length, deadIds });
  } catch (e) {
    return c.json({ error: e instanceof Error ? e.message : String(e) }, 502);
  }
});

// pixiv 作品ID 1件のミラー復旧 (SSE: hit/wayback/done を順次送信)
// /api/recover: 同一IDの検索を合流し、完了分は30分キャッシュする。
// 複数ユーザーが同じ作品を検索しても上流へは1回の検索しか飛ばない
type RecoverEvent = { ev: "hit" | "wayback" | "done"; data: unknown };
type RecoverEntry = {
  log: RecoverEvent[];
  waiters: Set<(e: RecoverEvent) => void>;
  finished: boolean;
  at: number;
  expiresAt: number;
};
const recoverEntries = new Map<string, RecoverEntry>();
const RECOVER_TTL = 30 * 60_000;

function sweepRecover() {
  const now = Date.now();
  for (const [k, e] of recoverEntries) {
    const dead = e.finished ? e.expiresAt <= now : now - e.at > 3 * 60_000;
    if (dead) recoverEntries.delete(k);
  }
  // 異常に増えたら古い完了分から落とす (Mapの無限成長防止)
  if (recoverEntries.size <= 1024) return;
  const finished = [...recoverEntries.entries()]
    .filter(([, e]) => e.finished)
    .sort((a, b) => a[1].at - b[1].at);
  for (const [k] of finished) {
    if (recoverEntries.size <= 1024) break;
    recoverEntries.delete(k);
  }
}

/** IDの検索エントリを取得 (無ければ検索を開始する)。実行中の検索には途中参加できる */
function recoverEntry(id: string): RecoverEntry {
  sweepRecover();
  const existing = recoverEntries.get(id);
  if (existing) return existing;
  const entry: RecoverEntry = {
    log: [],
    waiters: new Set(),
    finished: false,
    at: Date.now(),
    expiresAt: 0,
  };
  recoverEntries.set(id, entry);
  const push = (ev: RecoverEvent["ev"], data: unknown) => {
    if (entry.finished) return;
    const item: RecoverEvent = { ev, data };
    entry.log.push(item);
    if (ev === "done") entry.finished = true;
    for (const w of entry.waiters) w(item);
    if (ev === "done") entry.waiters.clear();
  };
  recoverPixivStream(
    id,
    {
      onHit: (hit) => push("hit", hit),
      onWayback: (snapshots) => {
        if (snapshots.length) push("wayback", snapshots);
      },
      onDone: (errors) => {
        entry.expiresAt = Date.now() + RECOVER_TTL;
        push("done", { errors });
      },
    },
    { waitWayback: false },
  ).catch((e) => {
    entry.expiresAt = Date.now() + RECOVER_TTL;
    push("done", { errors: [e instanceof Error ? e.message : String(e)] });
  });
  return entry;
}

app.get("/api/recover", (c) => {
  const id = c.req.query("id") ?? "";
  if (!/^\d+$/.test(id)) return c.json({ error: "作品IDが不正です" }, 400);
  return streamSSE(c, async (stream) => {
    // イベントは直列に書き込む (同時writeSSEの混線防止のため直前の書き込みをawaitしてから次を書く)
    let tail: Promise<void> = Promise.resolve();
    const send = (event: string, data: unknown) => {
      tail = tail.then(() =>
        stream.writeSSE({ event, data: JSON.stringify(data) }).then(() => undefined),
      );
    };
    const entry = recoverEntry(id);
    // 開始済みの検索に途中参加する (記録済みイベントを再生してから以降を購読)
    for (const item of entry.log) send(item.ev, item.data);
    if (entry.finished) {
      await tail;
      return;
    }
    await new Promise<void>((resolve) => {
      entry.waiters.add((item) => {
        send(item.ev, item.data);
        if (item.ev === "done") resolve();
      });
    });
    await tail;
  });
});

// 作者プロフィール (danbooru artist entry → pixiv / X から表示名・アイコン)
app.get("/api/artist", async (c) => {
  const name = (c.req.query("name") ?? "").trim().slice(0, 100);
  if (!name) return c.json({ error: "name is required" }, 400);
  const profile = await resolveArtist(name);
  return c.json(profile);
});

// 画像プロキシ。gelbooru 等は外部埋め込みで Referer 検査に引っかかるため同一路経由で取得する。
// SSRF防止のため booru 系 CDN のホワイトリスト内のホスト (とそのサブドメイン) のみ許可
const IMG_HOSTS = [
  "gelbooru.com",
  "donmai.us",
  "yande.re",
  "konachan.net",
  "konachan.com",
  "sakugabooru.com",
  "e621.net",
  "e926.net",
  "anime-pictures.net",
  "pximg.net",
  "pixiv.re",
  "safebooru.org",
  "xbooru.com",
  "tbib.org",
  "zombooru.com",
  "hypnohub.net",
  "aibooru.online",
  "mobius.social",
  // X (Twitter) のアバター (fxtwitter API が pbs.twimg.com のURLを返す)
  "twimg.com",
];
const allowedImgHost = (hostname: string) =>
  IMG_HOSTS.some((h) => hostname === h || hostname.endsWith(`.${h}`));
const IMG_UA = "pixivback/0.1 (dead pixiv recovery)";
const IMG_MAX_BYTES = 128 * 1024 * 1024; // 画像の上限。異常に大きい応答は落とす

app.get("/api/img", async (c) => {
  const target = (c.req.query("url") ?? "").slice(0, 2048);
  let u: URL;
  try {
    u = new URL(target);
  } catch {
    return c.json({ error: "URLが不正です" }, 400);
  }
  // 生文字列ではなくURLパーサーの解釈結果で判定する (パーサー差異の突き放し防止)
  if (
    (u.protocol !== "https:" && u.protocol !== "http:") ||
    u.username ||
    u.password ||
    (u.port !== "" && u.port !== "80" && u.port !== "443") ||
    !allowedImgHost(u.hostname)
  ) {
    return c.json({ error: "許可されていないホストです" }, 400);
  }
  try {
    const upstream = await fetch(u, {
      headers: {
        "User-Agent": IMG_UA,
        // i.pximg.net は Referer が pixiv 必須
        Referer: u.hostname.endsWith("pximg.net") ? "https://www.pixiv.net/" : `${u.origin}/`,
      },
      signal: AbortSignal.timeout(60_000),
    });
    // リダイレクト後にホワイトリスト外へ出ていないか (リダイレクト経由のSSRF対策)
    if (!allowedImgHost(new URL(upstream.url).hostname)) {
      return c.json({ error: "許可されていないホストです" }, 400);
    }
    if (!upstream.ok || !upstream.body) {
      return c.json({ error: `画像の取得に失敗しました (${upstream.status})` }, 502);
    }
    // 画像以外 (HTMLページ等) は同一オリジン経由で出させない (フィッシング等の悪用対策)
    const type = upstream.headers.get("content-type") ?? "";
    if (!type.startsWith("image/")) {
      return c.json({ error: "画像以外の応答です" }, 502);
    }
    const len = Number(upstream.headers.get("content-length") ?? 0);
    if (len > IMG_MAX_BYTES) {
      return c.json({ error: "画像が大きすぎます" }, 502);
    }
    return new Response(upstream.body, {
      headers: {
        "Content-Type": type || "image/jpeg",
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch (e) {
    return c.json({ error: e instanceof Error ? e.message : String(e) }, 502);
  }
});

// Nuxt の静的ビルド (web/.output/public) を配信
app.use("/*", serveStatic({ root: "./web/.output/public" }));
app.get(
  "/",
  serveStatic({ root: "./web/.output/public", rewriteRequestPath: () => "/index.html" }),
);
// 生成された静的ページ (規約・ポリシー)
for (const page of ["/terms", "/privacy"]) {
  app.get(
    page,
    serveStatic({ root: "./web/.output/public", rewriteRequestPath: () => `${page}/index.html` }),
  );
}

export default {
  port: Number(process.env.PORT ?? 3200),
  // SSE でイベント間が空くためアイドルタイムアウトを延長 (既定10s)
  idleTimeout: 120,
  fetch: app.fetch,
};
