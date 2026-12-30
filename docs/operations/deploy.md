# デプロイ

## パイプライン

1. `master` への push で GitHub Actions (`ghcr.yml`) が Docker イメージをビルドし、`ghcr.io/y-exe/pixivback:{latest, sha-<短縮SHA>}` を push
2. `y-exe/vps` リポジトリの `apps/pixivback/kustomization.yaml` の `newTag` を更新
3. Image Updater (digest 戦略) が GHCR の新 latest を検知し Application を更新
4. Argo CD が自動同期してクラスタに反映

### 反映の確認方法

`rollout status` は無変更でも成功を返すため信用せず、Pod の `startTime` と `IMAGEID` で新しいイメージに乗ったかを確認します。

## インフラ構成

- 公開URL: `pixivback.yexe.xyz` (Cloudflare → VPS nginx → WireGuard → Traefik → クラスタ内 Service)
- イメージは単一の Bun プロセスで API と静的配信を行う (`Dockerfile`)
- 秘密情報 (`PIXIV_PHPSESSID` 等) はクラスタの Secret (`pixivback-env`) で管理し、リポジトリには含めない

## 保護と設定

- **レート制限** (`src/ratelimit.ts`): IP単位の固定窓。check 10・recover 120・artist 60・img 300 (リクエスト数/60秒) と `/api` 全体で 700/分。超過時は 429 + `Retry-After`
- **CSRF 対策**: 外部オリジンからの `/api` 呼び出しは 403 で拒否
- **セキュリティヘッダー**: CSP・X-Frame-Options・nosniff 等を全レスポンスに付与
- **画像プロキシ**: ホワイトリスト内のホストのみ転送。URLパーサーで検証し、リダイレクト先も確認 (SSRF対策)。ユーザー入力のURLは pixiv.net の作品/ブックマークURLのみ受け付け、上流から受け取るURLは http(s) のみ通す
- **キャッシュ**: `/_nuxt/` のハッシュ付き資産は1年 (immutable)、HTML は都度再検証、API 応答はキャッシュしない (`/api/img` を除く)。テキストレスポンスは gzip 圧縮