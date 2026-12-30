# 設計・構成

## ディレクトリ構成

| パス | 内容 |
| --- | --- |
| `src/main.ts` | CLI エントリ。URL解釈と出力 |
| `src/pixiv.ts` | pixiv ajax クライアントと削除済み判定 |
| `src/server.ts` | APIサーバー (Hono on Bun)。セキュリティヘッダー・レート制限・圧縮と Nuxt ビルド物の配信 |
| `src/providers/index.ts` | ミラー検索の統合。段階検索と SSE 出力 |
| `src/providers/*.ts` | 各ミラーサイトの実装 (danbooru / gelbooru / moebooru / philomena / e621 / anime-pictures / wayback / pixiv.re) |
| `src/artist.ts` + `artist-source.ts` | 作者プロフィール解決 (キャッシュと優先順位) |
| `src/ratelimit.ts` | IP単位の固定窓レート制限 (メモリ内) |
| `web/app/pages/` | トップ (`index.vue`)・利用規約・プライバシーポリシー |
| `web/app/components/` | 結果カード (`ResultCard.vue`) と拡大表示 (`LightBox.vue`) |
| `web/app/composables/` | check / SSE受信まわり (`useRecovery.ts`) |
| `web/app/lib/` | 型・画像候補・カード表示・マソンリーグリッドの純粋関数 |
| `web/` | フロントエンド (Nuxt + Tailwind CSS)。白背景 × 黒のシンプルデザイン |

## 削除済み・非公開の判定

pixiv のブックマーク一覧は、閲覧できない作品をタイトル/作者名 `-----`・作者ID `0`・共通プレースホルダー画像で返します。この形に一致した作品を「削除済み・非公開」とみなし、IDを抽出します。

## ミラー検索の流れ (`src/providers/index.ts`)

1. **段1 (ID検索)**: 全プロバイダに pixiv ID で問い合わせる (Danbooru `pixiv:<id>`、それ以外は `source:*<id>*`)。全サイト並列で、25秒応答のないサイトは打ち切って全体の完了を待たせない
2. **段2 (md5クロス検索)**: 段1で見つかった画像の md5 を、まだヒットのないサイトで検索。ソース未登録のサイトからも引ける。段1で失敗したサイトは黙って再試行し、エラー表示の重複を防ぐ
3. **Wayback**: pixiv 作品ページのアーカイブを現行URL + 旧URL形式で確認
4. **pixiv.re**: IDから画像を直接解決するプロキシ

## API

| エンドポイント | 内容 |
| --- | --- |
| `GET /api/check?url=` | ブックマーク一覧URLから削除済み・非公開の作品IDを検出。作品単体URLも可 |
| `GET /api/recover?id=` | 作品ID 1件のミラー復旧。SSE で `hit` / `wayback` / `done` を順次送信 |
| `GET /api/artist` | 作者プロフィール解決 (キャッシュ付き) |
| `GET /api/img?url=` | 画像プロキシ。ホワイトリスト内のホストのみ転送 |

## フロントエンド (`web/`)

- Nuxt の pages でトップ / 利用規約 / プライバシーポリシーを構成し、`bun run web:build` で静的生成したものを APIサーバーが配信します
- フォントは Google Fonts CDN から Noto Sans JP (400/600/700, `display=swap`) を読み込みます。SEO 用に `web/public/` へ robots.txt・sitemap.xml・favicon.svg を置き、各ページは canonical と OG タグを持ちます (CSP は `src/server.ts` で許可)
- 検索は `useRecovery` が `/api/check` → `/api/recover` (SSE) を管理し、結果をマソンリーグリッドで配置します (推定高さで最短列へ決定的に配置)