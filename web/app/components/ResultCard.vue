<script setup lang="ts">
import {
  artistLink,
  artistName,
  artistOf,
  avatarSrcOf,
  headLogos,
  idLine,
  mirrorLogos,
  timeOf,
} from "~/lib/card";
import { currentImg, imgProxy, linkOnly, onImgError, onImgLoad, shotStyle } from "~/lib/images";
import type { ImgCandidate, Slot } from "~/lib/types";

const props = defineProps<{ r: Slot }>();
const emit = defineEmits<{ open: [c: ImgCandidate] }>();

const img = computed(() => currentImg(props.r));

/** ロゴの読み込みに失敗したら壊れた画像を出さず非表示にする */
const hideLogo = (e: Event) => {
  (e.target as HTMLImageElement).style.visibility = "hidden";
};
</script>

<template>
  <section class="rounded-2xl bg-card">
    <!-- 作者行 (アイコン+作者名 左、出典ロゴ 右) -->
    <div class="flex items-center gap-2.5 px-3.5 pt-[13px]">
      <a
        v-if="avatarSrcOf(r)"
        class="block shrink-0 rounded-full transition-[filter] duration-150 hover:brightness-75"
        :href="artistLink(r) ?? `https://www.pixiv.net/artworks/${r.pixivId}`"
        target="_blank"
        rel="noopener"
      >
        <img
          class="size-11 rounded-full bg-bg object-cover"
          :src="avatarSrcOf(r) || ''"
          referrerpolicy="no-referrer"
          alt=""
          width="44"
          height="44"
          loading="lazy"
        >
      </a>
      <div v-else class="size-11 shrink-0 rounded-full bg-border" aria-hidden="true" />
      <div class="min-w-0 flex-1">
        <div class="flex flex-wrap items-baseline gap-2">
          <a
            v-if="artistName(r)"
            class="max-w-[200px] truncate text-[15px] font-bold text-fg hover:underline"
            :href="artistLink(r) ?? `https://www.pixiv.net/artworks/${r.pixivId}`"
            target="_blank"
            rel="noopener"
            :title="artistOf(r).tag ?? ''"
          >{{ artistName(r) }}</a>
          <span v-else class="text-[15px] font-semibold text-muted">作者不明</span>
        </div>
        <a
          class="mt-0.5 block font-mono text-[12px] text-muted no-underline hover:text-fg"
          :href="idLine(r).href"
          target="_blank"
          rel="noopener"
        >{{ idLine(r).label }}</a>
      </div>
      <span class="inline-flex shrink-0 items-center gap-2">
        <a
          v-for="l in headLogos(r)"
          :key="l.key"
          :href="l.url"
          target="_blank"
          rel="noopener"
          :title="`${l.label}で見る`"
          :aria-label="`${l.label}で見る`"
          class="inline-flex text-muted transition-opacity duration-150 hover:opacity-70"
        >
          <img
            class="size-7 rounded object-contain"
            :src="l.src"
            alt=""
            loading="lazy"
            referrerpolicy="no-referrer"
            @error="hideLogo"
          >
        </a>
      </span>
    </div>

    <!-- 10秒で見つからなければ一旦失敗表示にする (裏ではさらに15秒検索して、ヒットしたら解除) -->
    <p v-if="!r.mirrors.length && r.fail && !r.done" class="mx-3.5 mb-1 mt-3.5 text-[13px] text-muted">
      ミラーは見つかりませんでした
      <span class="ml-1 inline-flex items-center gap-1.5 text-[12px] opacity-70">
        <span class="size-3 animate-spin rounded-full border-2 border-border border-t-accent" /> さらに検索中...
      </span>
    </p>
    <p v-else-if="!r.mirrors.length && !r.done" class="mx-3.5 mb-1 mt-3.5 flex items-center gap-2 text-[13px] text-muted">
      <span class="size-3.5 animate-spin rounded-full border-2 border-border border-t-accent" /> ミラーを検索中...
    </p>

    <div
      v-else-if="img"
      class="group relative mx-3.5 mt-3 block cursor-zoom-in overflow-hidden rounded-2xl border border-border bg-bg"
      :style="shotStyle(r)"
      :title="`${img.site} の投稿を拡大表示`"
      @click="emit('open', img)"
    >
      <img
        :src="imgProxy(img.url)"
        referrerpolicy="no-referrer"
        alt=""
        class="block h-auto w-full duration-250 transition-[opacity,filter] group-hover:brightness-80"
        :class="r.loadedUrl === img.url ? 'opacity-100' : 'opacity-0'"
        @error="onImgError(r)"
        @load="onImgLoad($event, r)"
      >
      <span v-if="r.loadedUrl !== img.url" class="absolute inset-0 flex items-center justify-center">
        <span class="size-[22px] animate-spin rounded-full border-[3px] border-border border-t-accent" />
      </span>
    </div>
    <div v-else-if="r.mirrors.length" class="mx-3.5 mt-3 flex flex-wrap gap-2 text-[12px]">
      <a v-for="m in linkOnly(r)" :key="m.postUrl" :href="m.postUrl" target="_blank" rel="noopener">{{ m.site }} の投稿 →</a>
    </div>
    <p v-else-if="r.done" class="my-[13px] py-6 text-center text-[13px] text-muted">ミラーは見つかりませんでした</p>

    <!-- フッター (転載サイトロゴ / 時刻 / 共有) -->
    <div v-if="r.mirrors.length" class="flex items-center gap-3.5 px-3.5 pb-[13px] pt-2.5 text-[14px] text-muted">
      <span class="inline-flex shrink-0 items-center gap-1.5">
        <a
          v-for="l in mirrorLogos(r)"
          :key="l.site"
          :href="l.postUrl"
          target="_blank"
          rel="noopener"
          :title="`${l.label}で見る`"
          :aria-label="`${l.label}で見る`"
          class="inline-flex text-muted transition-opacity duration-150 hover:opacity-70"
        >
          <img
            class="size-5 rounded object-contain"
            :src="l.src"
            alt=""
            loading="lazy"
            referrerpolicy="no-referrer"
            @error="hideLogo"
          >
        </a>
      </span>
      <time v-if="timeOf(r)" class="ml-auto min-w-0 whitespace-nowrap text-[13px]" :title="`転載日: ${timeOf(r)}`">{{ timeOf(r) }}</time>
    </div>

    <ul v-if="r.errors.length" class="mx-3.5 mt-3 list-none text-[12px] text-warn">
      <li v-for="e in r.errors" :key="e">{{ e }}</li>
    </ul>
  </section>
</template>