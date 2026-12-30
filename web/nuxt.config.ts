// 開発時は /api を bun run serve (http://127.0.0.1:3200) にプロキシする
import tailwindcss from "@tailwindcss/vite";

export default defineNuxtConfig({
  compatibilityDate: "2026-01-01",
  devtools: { enabled: false },
  devProxy: {
    "/api": { target: "http://127.0.0.1:3200/api", changeOrigin: false },
  },
  css: ["~/assets/css/tailwind.css"],
  vite: { plugins: [tailwindcss()] },
  app: {
    head: {
      htmlAttrs: { lang: "ja" },
      title: "Pixiv削除済みブックマーク復旧ツール",
      script: [
        { src: "https://www.googletagmanager.com/gtag/js?id=GTM-P9ZSXZRM", async: true },
        {
          innerHTML:
            "window.dataLayer = window.dataLayer || [];function gtag(){dataLayer.push(arguments);}gtag('js', new Date());gtag('config', 'GTM-P9ZSXZRM');",
        },
      ],
      link: [
        // Google Fonts (Noto Sans JP)。あらかじめ接続しておいてフォント読み込みを速くする
        { rel: "preconnect", href: "https://fonts.googleapis.com" },
        { rel: "preconnect", href: "https://fonts.gstatic.com", crossorigin: "" },
        {
          rel: "stylesheet",
          href: "https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;600;700&display=swap",
        },
        { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
      ],
      meta: [
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        {
          name: "description",
          content:
            "pixivの公開ブックマークから削除済み・非公開の作品を検出し、Danbooru・GelbooruなどのミラーサイトやWayback Machineから復旧を試みるWebツール。ログイン不要・無料で使えます。",
        },
        { name: "robots", content: "index, follow" },
        { property: "og:site_name", content: "Pixiv削除済みブックマーク復旧ツール" },
        { property: "og:type", content: "website" },
        { property: "og:locale", content: "ja_JP" },
        { name: "twitter:card", content: "summary" },
        { name: "twitter:site", content: "@y__exe" },
      ],
    },
  },
});