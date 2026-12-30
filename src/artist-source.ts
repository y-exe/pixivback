// 作者プロフィールの取得元。danbooru artist entry の URL から辿れる pixiv / X から取得する
const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

/** pixivユーザーIDから表示名とアイコン (/ajax/user/<id>、無認証可) */
export async function pixivProfile(
  userId: string,
): Promise<{ name: string; avatar: string } | null> {
  const res = await fetch(`https://www.pixiv.net/ajax/user/${encodeURIComponent(userId)}?lang=ja`, {
    headers: { "User-Agent": BROWSER_UA, Referer: "https://www.pixiv.net/" },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) return null;
  const json = (await res.json()) as {
    error?: boolean;
    body?: { name?: string; image?: string; imageBig?: string };
  };
  if (json.error || !json.body) return null;
  const avatar = json.body.imageBig || json.body.image || "";
  return { name: (json.body.name ?? "").trim(), avatar: avatar || "" };
}

/** pixiv作品IDから作者のユーザーID (/ajax/illust、無認証可。削除済み作品は error になる) */
export async function pixivIllustUser(
  artworkId: string,
): Promise<{ userId: string; userName: string } | null> {
  const res = await fetch(
    `https://www.pixiv.net/ajax/illust/${encodeURIComponent(artworkId)}?lang=ja`,
    {
      headers: { "User-Agent": BROWSER_UA, Referer: "https://www.pixiv.net/" },
      signal: AbortSignal.timeout(15_000),
    },
  );
  if (!res.ok) return null;
  const json = (await res.json()) as {
    error?: boolean;
    body?: { userId?: string; userName?: string };
  };
  if (json.error || !json.body?.userId) return null;
  return { userId: json.body.userId, userName: json.body.userName ?? "" };
}

/** X (Twitter) のハンドルから表示名とアイコン (fxtwitter 経由) */
export async function xProfile(handle: string): Promise<{ name: string; avatar: string } | null> {
  const res = await fetch(`https://api.fxtwitter.com/${encodeURIComponent(handle)}`, {
    headers: { "User-Agent": BROWSER_UA },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { user?: { name?: string; avatar_url?: string } };
  if (!json.user) return null;
  return {
    name: (json.user.name ?? "").trim(),
    avatar: json.user.avatar_url ?? "",
  };
}
