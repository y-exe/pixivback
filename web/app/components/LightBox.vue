<script setup lang="ts">
import { imgProxy } from "~/lib/images";

/** 拡大表示 (黒ぼかし背景 + クリックでズーム)。lb が null の間は非表示 */
const props = defineProps<{ lb: { url: string; site: string; postUrl: string } | null }>();
const emit = defineEmits<{ close: [] }>();

const zoomed = ref(false);
watch(
  () => props.lb,
  () => (zoomed.value = false),
);

function onKeydown(e: KeyboardEvent) {
  if (e.key === "Escape" && props.lb) emit("close");
}
onMounted(() => window.addEventListener("keydown", onKeydown));
onBeforeUnmount(() => window.removeEventListener("keydown", onKeydown));
</script>

<template>
  <div
    v-if="lb"
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/82 backdrop-blur-[8px]"
    @click.self="emit('close')"
  >
    <div class="absolute inset-x-0 top-0 flex items-center justify-between px-5 py-3.5 text-white/92">
      <span class="text-[13px] font-semibold capitalize">{{ lb.site }}</span>
      <a
        :href="lb.postUrl"
        target="_blank"
        rel="noopener"
        class="text-[13px] text-white/92 hover:text-white hover:underline"
        @click.stop
      >元の投稿へ →</a>
    </div>
    <img
      :src="imgProxy(lb.url)"
      referrerpolicy="no-referrer"
      alt=""
      class="max-h-[86vh] max-w-[92vw] rounded-xl transition-transform duration-200"
      :class="zoomed ? 'scale-[2.5] cursor-zoom-out' : 'cursor-zoom-in'"
      @click.stop="zoomed = !zoomed"
    >
  </div>
</template>