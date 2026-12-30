// ブックマーク一覧ページURLから削除済み・非公開の作品IDを抽出するCLI
import { bookmarksPage, isDead, PixivError, parseBookmarkUrl } from "./pixiv";

const usage = `使い方: bun run src/main.ts <ブックマーク一覧のURL>...

例:
  bun run src/main.ts "https://www.pixiv.net/users/83925888/bookmarks/artworks?p=14"
`;

async function main() {
  const urls = Bun.argv.slice(2).filter((a) => a && !a.startsWith("-"));
  if (!urls.length) {
    console.error(usage);
    process.exit(1);
  }

  const deadAll: Array<{ url: string; id: string }> = [];
  for (const url of urls) {
    const parsed = parseBookmarkUrl(url);
    if (!parsed) {
      console.error(`対応していないURL: ${url}`);
      process.exit(1);
    }
    const { total, works } = await bookmarksPage(parsed.userId, parsed.page);
    const dead = works.filter(isDead);
    console.log(`${url}`);
    console.log(
      `  ${works.length} 件 (ブックマーク計 ${total} 件)、削除済み・非公開: ${dead.length} 件`,
    );
    for (const w of dead) {
      console.log(`    ${w.id}`);
      deadAll.push({ url, id: w.id });
    }
  }

  if (deadAll.length) {
    console.log(`\n[削除済み・非公開の作品ID]`);
    for (const d of deadAll) console.log(d.id);
  }
}

main().catch((e) => {
  console.error(e instanceof PixivError ? e.message : e);
  process.exit(1);
});
