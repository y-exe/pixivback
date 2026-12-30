# セットアップ

## 必要なもの

- [Bun](https://bun.sh) 1.x

## インストール

```console
$ bun install
$ cd web && bun install   # Webサイトのフロントエンド (Nuxt)
```

## 環境変数

```console
$ cp .env.example .env
```

| 変数 | 必須 | 内容 |
| --- | --- | --- |
| `PIXIV_PHPSESSID` | ○ | pixiv のログインCookie。ブラウザの開発者ツールから取得。CLI・API両方で使用 |
| `GELBOORU_USER_ID` / `GELBOORU_API_KEY` | − | Gelbooru 検索用 (無料アカウント)。未設定なら匿名で叩く |
| `PORT` | − | サーバーのポート (既定: 3200) |

`.env` は Bun が自動読み込みします。**cookie の値はリポジトリにコミットしないこと** (`.gitignore` 済)。

## 開発

| コマンド | 内容 |
| --- | --- |
| `bun run src/main.ts` | CLI 実行 |
| `bun run serve` | APIサーバー + Webサイト起動 (http://127.0.0.1:3200) |
| `bun run web:dev` | フロントエンドの開発サーバー (Nuxt, `/api` を上記にプロキシ) |
| `bun run web:build` | フロントエンドを静的ビルド (`web/.output/public`) |
| `bun run typecheck` | 型チェック (tsc --noEmit) |
| `bun run lint` | biome (API/CLI) + eslint (web) |

フロントだけ触るときは `bun run serve` + `bun run web:dev` を両方立てて `http://localhost:3000` を開くのが手早いです。コミット前には typecheck / lint / `bun run web:build` を通しておきます。