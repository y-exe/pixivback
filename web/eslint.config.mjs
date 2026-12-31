import js from "@eslint/js";
import pluginVue from "eslint-plugin-vue";
import tseslint from "typescript-eslint";

// Nuxt のオートインポートされるコンポーザブル/ユーティリティ
const nuxtGlobals = {
  useRecovery: "readonly",
  useHead: "readonly",
  NuxtLink: "readonly",
  NuxtPage: "readonly",
  ref: "readonly",
  computed: "readonly",
  reactive: "readonly",
  watch: "readonly",
  onMounted: "readonly",
  onBeforeUnmount: "readonly",
  defineNuxtConfig: "readonly",
  $fetch: "readonly",
  TextDecoder: "readonly",
  fetch: "readonly",
  console: "readonly",
  Event: "readonly",
  HTMLImageElement: "readonly",
  KeyboardEvent: "readonly",
  window: "readonly",
  document: "readonly",
  navigator: "readonly",
  setTimeout: "readonly",
  clearTimeout: "readonly",
};

export default [
  {
    ignores: [".nuxt/**", ".output/**", "node_modules/**"],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...pluginVue.configs["flat/essential"],
  {
    files: ["**/*.vue"],
    languageOptions: {
      parserOptions: { parser: tseslint.parser },
      globals: nuxtGlobals,
    },
  },
  {
    // pages/ は Nuxt のルーティング規約でファイル名=ルートになるため例外
    files: ["app/pages/**/*.vue"],
    rules: { "vue/multi-word-component-names": "off" },
  },
  {
    // public/ の素のJSはブラウザで動くスニペット (dataLayer は gtag.js が作るグローバル)
    files: ["public/**/*.js"],
    languageOptions: {
      globals: {
        window: "readonly",
        dataLayer: "writable",
      },
    },
  },
];