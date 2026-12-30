<div align="center">

# Pixiv削除済みブックマーク復旧ツール

削除済み・非公開になった pixiv のブックマークを、各種ミラーサイトからできるだけ復旧するCLI & Webサイト

[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](https://www.gnu.org/licenses/gpl-3.0)
![Version](https://img.shields.io/badge/version-0.1.0-green)
![Language](https://img.shields.io/badge/language-TypeScript-3178c6)
![Runtime](https://img.shields.io/badge/runtime-Bun-f472b6)

</div>

## できること

- **CLI**: ブックマーク一覧から削除済み・非公開の作品IDを検出
- **Webサイト**: 検出した作品を Danbooru / Gelbooru 等のミラーと Wayback Machine から復旧し、画像で表示

## 使い方

```console
# CLI: ブックマーク一覧のURLから削除済み・非公開の作品IDを出力
$ bun run src/main.ts "https://www.pixiv.net/users/83925888/bookmarks/artworks?p=14"

# Webサイト: 起動してフォームにURLを貼るだけ
$ bun run serve   # http://127.0.0.1:3200
```

詳しい使い方とエラー表示の読み方は [ドキュメント](docs/README.md) を参照してください。

## セットアップ

[Bun](https://bun.sh) が必要です。

```console
$ bun install
$ cd web && bun install   # Webサイトのフロントエンド (Nuxt)
$ cp .env.example .env    # PIXIV_PHPSESSID を記入
```

環境変数の詳細は [セットアップ](docs/development/setup.md) を参照してください。

## ドキュメント

| ドキュメント | 内容 |
| --- | --- |
| [使い方](docs/guide/usage.md) | CLI と Webサイトの詳しい使い方 |
| [セットアップ](docs/development/setup.md) | 環境構築と開発コマンド |
| [設計・構成](docs/development/design.md) | コードベースの構成と検索の仕組み |
| [デプロイ](docs/operations/deploy.md) | 本番環境への反映の流れと運用上の設定 |

## ライセンス

[GPL-3.0](LICENSE)