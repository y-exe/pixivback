// 結果カードの表示ヘルパー: 作者解決・出典ロゴ・転載日時
import { ref } from "vue";
import { brandOfSite, brandOfUrl, faviconOf } from "./brands";
import { imgProxy } from "./images";
import type { Slot } from "./types";

export interface ArtistInfo {
  displayName: string | null;
  avatar: string | null;
  profileUrl: string | null;
  pixivUserId: string | null;
}

/** 作者タグ → プロフィール (表示名・アイコン) のキャッシュ。/api/artist で取得 */
const artistCache = ref<Record<string, ArtistInfo>>({});
const fetchingArtists = new Set<string>();

export function ensureArtist(name: string) {
  if (artistCache.value[name] || fetchingArtists.has(name)) return;
  fetchingArtists.add(name);
  $fetch<ArtistInfo>("/api/artist", { params: { name } })
    .then((info) => {
      artistCache.value = { ...artistCache.value, [name]: info };
    })
    .catch(() => {})
    .finally(() => fetchingArtists.delete(name));
}

/** カードの代表作者 (artist タグを持つヒット) と解決済みプロフィール */
export function artistOf(r: Slot): { tag: string | null; info: ArtistInfo | null } {
  const tag = r.mirrors.find((m) => m.artist)?.artist ?? null;
  return { tag, info: tag ? artistCache.value[tag] ?? null : null };
}

/** 作者名の表示 (X/pixivの表示名 → danbooruタグ) */
export function artistName(r: Slot): string | null {
  const { tag, info } = artistOf(r);
  if (!tag) return null;
  return info?.displayName || tag;
}

/** 作者リンク (pixivプロフィール → danbooruのartist page) */
export function artistLink(r: Slot): string | null {
  const { tag, info } = artistOf(r);
  if (info?.profileUrl) return info.profileUrl;
  if (tag) return `https://danbooru.donmai.us/posts?tags=${encodeURIComponent(tag)}`;
  return null;
}

/** サブ行のID表示 (作者のpixivユーザーID。解決できないときは作品ID) */
export function idLine(r: Slot): { label: string; href: string } {
  const uid = artistOf(r).info?.pixivUserId;
  if (uid) return { label: `ID: ${uid}`, href: `https://www.pixiv.net/users/${uid}` };
  return { label: `ID: ${r.pixivId}`, href: `https://www.pixiv.net/artworks/${r.pixivId}` };
}

/** アイコンURL (pximg はプロキシ経由) */
export function avatarSrcOf(r: Slot): string | null {
  const u = artistOf(r).info?.avatar;
  if (!u) return null;
  // 全て /api/img 経由に統一 (CSPのimg-srcを'self'主体に保つため)
  return imgProxy(u);
}

/** ヘッダー右上のロゴ (元URLのpixiv + 出典URL) */
export function headLogos(r: Slot): Array<{ key: string; label: string; src: string | null; url: string }> {
  const logos: Array<{ key: string; label: string; src: string | null; url: string }> = [];
  const seen = new Set<string>();
  const push = (url: string) => {
    let host = "";
    try {
      host = new URL(url).hostname.toLowerCase();
    } catch {
      return;
    }
    // 未収録ブランドはドメインのfaviconで表示する (汎用リンクアイコンは使わない)
    const b = brandOfUrl(url) ?? { key: host, label: host, src: null };
    if (seen.has(b.key)) return;
    seen.add(b.key);
    logos.push({ key: b.key, label: b.label, src: b.src ?? faviconOf(host), url });
  };
  push(`https://www.pixiv.net/artworks/${r.pixivId}`);
  for (const m of r.mirrors) if (m.sourceUrl) push(m.sourceUrl);
  return logos;
}

/** フッター左の転載サイトロゴ (サイトごとに1つ、最初のヒットの投稿URL) */
export function mirrorLogos(r: Slot): Array<{ site: string; label: string; src: string | null; postUrl: string }> {
  const seen = new Set<string>();
  const logos: Array<{ site: string; label: string; src: string | null; postUrl: string }> = [];
  for (const m of r.mirrors) {
    if (seen.has(m.site)) continue;
    seen.add(m.site);
    const b = brandOfSite(m.site);
    let host = "";
    try {
      host = new URL(m.postUrl).hostname.toLowerCase();
    } catch {
      // パースできないURLはロゴなし
    }
    logos.push({ site: m.site, label: b.label, src: b.src ?? (host ? faviconOf(host) : null), postUrl: m.postUrl });
  }
  return logos;
}

/** 転載日時の表示 (もっとも古いヒットの日時) */
export function timeOf(r: Slot): string | null {
  const times = r.mirrors.map((m) => m.createdAt).filter((t): t is number => t != null);
  if (!times.length) return null;
  const d = new Date(Math.min(...times));
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}`;
}