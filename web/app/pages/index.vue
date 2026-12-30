<script setup lang="ts">
import { COL_GAP, columnsOf, MAX_CARD } from "~/lib/grid";
import type { ImgCandidate } from "~/lib/types";

const { url, loading, error, data, results, gotCount, pendingCount, pasteUrl, check } = useRecovery();

useHead({
  title: "Pixiv削除済みブックマーク復旧ツール",
  meta: [
    {
      name: "description",
      content:
        "pixivの公開ブックマークから削除済み・非公開の作品を検出し、Danbooru・GelbooruなどのミラーサイトやWayback Machineから復旧を試みるWebツール。",
    },
    { property: "og:title", content: "Pixiv削除済みブックマーク復旧ツール" },
    {
      property: "og:description",
      content:
        "pixivの公開ブックマークから削除済み・非公開の作品を検出し、ミラーサイトやWayback Machineから復旧を試みます。",
    },
    { property: "og:url", content: "https://pixivback.yexe.xyz/" },
  ],
  link: [{ rel: "canonical", href: "https://pixivback.yexe.xyz/" }],
});

/* --- マソンリーグリッド (推定高さで最短列へ決定的に配置) --- */
const vw = ref(typeof window !== "undefined" ? window.innerWidth : 1200);
function onResize() {
  vw.value = window.innerWidth;
}
onMounted(() => window.addEventListener("resize", onResize));
onBeforeUnmount(() => window.removeEventListener("resize", onResize));

const gridInner = computed(() => Math.max(0, Math.min(vw.value, 1200) - 48));
/** 画面幅と結果件数から列数を決める (幅優先で最大4列、件数が少なければ減らす) */
const colCount = computed(() => {
  const byWidth = gridInner.value >= 1080 ? 4 : gridInner.value >= 800 ? 3 : gridInner.value >= 520 ? 2 : 1;
  return Math.min(byWidth, Math.max(results.value.length, 1));
});
const cardWidth = computed(() =>
  Math.min(MAX_CARD, (gridInner.value - COL_GAP * (colCount.value - 1)) / colCount.value),
);
const columns = computed(() => columnsOf(results.value, cardWidth.value, colCount.value));

/* --- ライトボックス --- */
const lightbox = ref<{ url: string; site: string; postUrl: string } | null>(null);
function openLightbox(c: ImgCandidate) {
  lightbox.value = { url: c.url, site: c.site, postUrl: c.postUrl };
}
</script>

<template>
  <div>
    <main class="mx-auto max-w-[680px] px-6 pb-8 pt-18">
      <header class="mb-8 text-center">
        <h1 class="text-[32px] font-bold leading-[1.35] tracking-[-0.02em]">Pixiv削除済みブックマーク復旧ツール</h1>
        <!-- 何も入力されていない時の案内: 削除済み作品の見た目と説明 -->
        <div v-if="!data" class="mt-6 flex flex-wrap items-center justify-center gap-7 text-center">
          <div
            class="flex size-[112px] shrink-0 flex-col items-center justify-center gap-2 rounded-lg bg-card text-center text-[12px] font-semibold leading-normal text-muted"
            aria-hidden="true"
          >
            <svg class="block" viewBox="0 0 24 24" width="48" height="48"><path fill="currentColor" fill-rule="evenodd" clip-rule="evenodd" d="M5 22C3.34315 22 2 20.6569 2 19V5C2 3.34315 3.34315 2 5 2H15C16.6569 2 18 3.34315 18 5V15H22V19C22 20.6569 20.6569 22 19 22H5ZM18 19C18 19.2652 18.1054 19.5196 18.2929 19.7071C18.4804 19.8946 18.7348 20 19 20C19.2652 20 19.5196 19.8946 19.7071 19.7071C19.8946 19.5196 20 19.2652 20 19V17H18V19ZM11.0819 16.8469C11.0819 17.4837 10.5656 18 9.92874 18C9.29189 18 8.77562 17.4837 8.77562 16.8469C8.77562 16.21 9.29189 15.6938 9.92874 15.6938C10.5656 15.6938 11.0819 16.21 11.0819 16.8469ZM11.0063 13.3967C11.0432 13.3229 11.117 13.203 11.1631 13.1292C11.4142 12.761 11.764 12.4544 12.1185 12.1435C12.9365 11.4263 13.7802 10.6866 13.4971 9.11635C13.2295 7.55733 11.9842 6.27505 10.4251 6.04443C8.5248 5.76768 6.84585 6.93925 6.33848 8.6182C6.18165 9.15325 6.58755 9.69753 7.14105 9.69753H7.32555C7.70378 9.69753 8.0082 9.43 8.13735 9.0979C8.43255 8.27688 9.2997 7.71415 10.2591 7.9171C11.1447 8.1016 11.7904 8.97798 11.7074 9.88203C11.6449 10.5864 11.1417 10.976 10.5834 11.4083C10.2349 11.678 9.86497 11.9644 9.56723 12.3543C9.54814 12.3734 9.4852 12.4627 9.43889 12.5283C9.41803 12.5579 9.40054 12.5827 9.39195 12.5942C9.30893 12.7233 9.19823 12.9447 9.14288 13.0923C9.13365 13.1015 9.13365 13.1108 9.13365 13.12C9.02295 13.4521 8.94915 13.8488 8.94915 14.3192H10.8034C10.8034 14.0886 10.831 13.8857 10.8956 13.6919C10.9049 13.655 10.9879 13.4244 11.0063 13.3967Z" /></svg>
            <span>削除済み<br>もしくは非公開</span>
          </div>
          <div class="w-[390px] max-w-full text-[14px]">
            <p class="mb-1.5 text-[15px] font-bold">こーゆう表示の奴をできるだけ復旧します</p>
            <p class="mb-1.5">自分の公開ブックマークページのURLを貼ってくれればOK</p>
            <p class="mb-1.5">ログインとかはないです</p>
          </div>
        </div>
      </header>

      <form class="flex flex-col gap-3 rounded-2xl bg-card p-[18px]" @submit.prevent="check">
        <div class="flex flex-col gap-1.5">
          <label for="bm-url" class="text-center text-[12px] font-semibold text-muted">PixivのブックマークURL (公開ブックマークのみ対応)</label>
          <div class="relative">
            <input
              id="bm-url"
              v-model="url"
              type="url"
              placeholder="https://www.pixiv.net/users/.../bookmarks/artworks?p=1"
              required
              class="w-full rounded-[11px] border border-border bg-bg py-3 pl-3.5 pr-[52px] text-[15px] font-semibold leading-[normal] text-fg transition-[box-shadow,background] duration-150 focus:border-transparent focus:shadow-[0_0_0_2px_var(--color-accent),0_0_0_5px_rgb(59_108_246_/_14%)] focus:outline-none"
            >
            <button
              type="button"
              class="absolute right-[7px] top-1/2 flex size-[34px] -translate-y-1/2 items-center justify-center rounded-[9px] border-[1.5px] border-border bg-bg p-0 font-bold text-fg transition-colors hover:border-accent hover:bg-accent-soft hover:text-accent"
              title="クリップボードから貼り付け"
              aria-label="クリップボードから貼り付け"
              @click="pasteUrl"
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
                <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
              </svg>
            </button>
          </div>
        </div>
        <button
          type="submit"
          class="cursor-pointer rounded-[11px] border-0 bg-fg p-3 text-[15px] font-bold leading-[normal] text-bg transition-opacity hover:opacity-85"
        >
          {{ loading ? "再検索" : "チェック" }}
        </button>
      </form>

      <!-- フッターリンク -->
      <nav class="mt-3 flex items-center justify-center gap-1.5 text-[12px] text-muted" aria-label="サイト情報">
        <NuxtLink to="/terms" class="text-muted transition-colors hover:text-fg">規約</NuxtLink>
        <span aria-hidden="true">・</span>
        <NuxtLink to="/privacy" class="text-muted transition-colors hover:text-fg">ポリシー</NuxtLink>
        <span aria-hidden="true">・</span>
        <a href="https://github.com/y-exe/pixivback" target="_blank" rel="noopener" class="text-muted transition-colors hover:text-fg">ソース</a>
      </nav>
      <div class="mt-1.5 flex items-center justify-center gap-1.5 text-[12px] text-muted">
        <span>開発 <a href="https://twitter.com/y__exe" target="_blank" rel="noopener" class="text-accent transition-colors hover:text-fg">@y__exe</a></span>
        <span aria-hidden="true">・</span>
        <span>PR : <a href="https://lolidb.top" target="_blank" rel="noopener" class="text-accent transition-colors hover:text-fg">lolidb.top</a></span>
        <span aria-hidden="true">・</span>
        <span>© 2026 yexe.xyz</span>
      </div>

      <p v-if="error" class="my-[13px] text-center text-[13px] text-danger">{{ error }}</p>

      <template v-if="data && data.mode === 'bookmarks'">
        <section class="mt-9 flex flex-col gap-0.5 text-[13px]">
          <template v-if="results.length">
            <p class="mb-0.5 mt-1.5 text-center font-jp text-[22px] font-bold leading-[1.5]">
              {{ data.workCount }}件中<strong>{{ results.length }}件</strong>が削除済み・非公開であることを発見しました！
            </p>
            <p v-if="pendingCount" class="mb-2 text-center text-[13px] text-muted">({{ gotCount }}/{{ results.length }}件の画像を取得)</p>
          </template>
        </section>

        <p v-if="!results.length" class="my-[13px] py-6 text-center text-[13px] text-muted">
          このページに削除済み・非公開の作品はありません 🎉
        </p>
      </template>
    </main>

    <div v-if="results.length" class="mx-auto mt-[18px] flex max-w-[1200px] items-start justify-center gap-3.5 px-6">
      <div v-for="(col, ci) in columns" :key="ci" class="flex min-w-0 flex-col gap-3.5" :style="{ width: cardWidth + 'px' }">
        <ResultCard v-for="r in col" :key="r.pixivId" :r="r" @open="openLightbox" />
      </div>
    </div>

    <LightBox :lb="lightbox" @close="lightbox = null" />
  </div>
</template>