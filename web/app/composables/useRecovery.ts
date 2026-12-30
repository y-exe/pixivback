// /api/check で対象を取得し、各作品の /api/recover (SSE) を受けて復旧状態を管理する
import { ensureArtist } from "~/lib/card";
import type { CheckResponse, MirrorHit, Slot } from "~/lib/types";

export function useRecovery() {
  const url = ref("");
  const loading = ref(false);
  const error = ref("");
  const data = ref<CheckResponse | null>(null);
  /** 復旧結果 (到着順に埋まる) */
  const results = ref<Slot[]>([]);
  /** カードに画像を表示できた件数 */
  const gotCount = computed(() => results.value.filter((r) => r.loadedUrl).length);
  /** 未解決 (画像未取得で、検索完了かつミラー無しでもない) の残り件数 */
  const pendingCount = computed(
    () => results.value.filter((r) => !r.loadedUrl && !(r.done && r.mirrors.length === 0)).length,
  );

  /** /api/recover (SSE) を受けて slot を順次更新 */
  async function recover(slotIndex: number, pixivId: string, signal: AbortSignal) {
    // スロット個別の中断用。25秒で見つからなければ打ち切り、新しい検索開始時は外側signalでも中断する
    const ctl = new AbortController();
    const onAbort = () => ctl.abort();
    signal.addEventListener("abort", onAbort, { once: true });
    // 10秒で何も見つかっていなければ失敗表示に切り替える (検索自体はさらに15秒続ける)
    const tFail = setTimeout(() => {
      if (signal.aborted) return;
      const s = results.value[slotIndex];
      if (s && !s.done && s.mirrors.length === 0) results.value[slotIndex] = { ...s, fail: true };
    }, 10_000);
    // 25秒でそれでも見つからなければ検索を打ち切って確定する
    const tStop = setTimeout(() => {
      if (signal.aborted) return;
      const s = results.value[slotIndex];
      if (s && !s.done && s.mirrors.length === 0) {
        results.value[slotIndex] = { ...s, done: true };
        ctl.abort();
      }
    }, 25_000);
    try {
      const res = await fetch(`/api/recover?id=${pixivId}`, { signal: ctl.signal });
      if (!res.ok || !res.body) throw new Error(`ストリームを開けませんでした (HTTP ${res.status})`);
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const chunks = buf.split("\n\n");
        buf = chunks.pop() ?? "";
        for (const chunk of chunks) {
          const event = chunk.match(/^event: (.+)$/m)?.[1];
          const dataLine = chunk.match(/^data: (.+)$/m)?.[1];
          if (!event || !dataLine) continue;
          const payload = JSON.parse(dataLine) as MirrorHit & { errors?: string[] };
          const slot = results.value[slotIndex];
          if (!slot) continue;
          if (event === "hit" && !slot.mirrors.some((m) => m.postUrl === payload.postUrl)) {
            // ヒットが出たら仮失敗表示は解除する
            results.value[slotIndex] = { ...slot, fail: false, mirrors: [...slot.mirrors, payload] };
            if (payload.artist) ensureArtist(payload.artist);
          } else if (event === "done") {
            results.value[slotIndex] = { ...slot, errors: payload.errors ?? [], done: true };
          }
        }
      }
    } finally {
      clearTimeout(tFail);
      clearTimeout(tStop);
      signal.removeEventListener("abort", onAbort);
    }
    const slot = results.value[slotIndex];
    if (slot && !slot.done) results.value[slotIndex] = { ...slot, done: true };
  }

  /** 入力欄右の貼り付けボタン: クリップボードのURLを入れる */
  async function pasteUrl() {
    try {
      const t = await navigator.clipboard.readText();
      if (t.trim()) url.value = t.trim();
    } catch {
      // 権限がない等は無視して入力欄へ
      document.getElementById("bm-url")?.focus();
    }
  }

  /** 実行中の検索。検索中に新しいチェックを開始したら前のものを中断する */
  let controller: AbortController | null = null;

  async function check() {
    if (!url.value) return;
    if (controller) controller.abort();
    const ctl = new AbortController();
    controller = ctl;
    loading.value = true;
    error.value = "";
    data.value = null;
    results.value = [];
    try {
      const res = await $fetch<CheckResponse>("/api/check", { params: { url: url.value }, signal: ctl.signal });
      data.value = res;
      const ids = res.mode === "artwork" ? [res.pixivId ?? ""] : (res.deadIds ?? []).map(String);
      results.value = ids.map((id) => ({ pixivId: id, done: false, imgIdx: 0, loadedUrl: null, mirrors: [], errors: [] }));
      await Promise.allSettled(
        results.value.map((s, i) =>
          recover(i, s.pixivId, ctl.signal).catch(() => {
            if (ctl.signal.aborted) return;
            // 429やネットワーク断で取れなかったslotを「検索中」のままにしない
            const slot = results.value[i];
            if (slot && !slot.done)
              results.value[i] = {
                ...slot,
                done: true,
                errors: [...slot.errors, "検索に失敗しました (時間を置いて再試行してください)"],
              };
          }),
        ),
      );
    } catch (e) {
      if (ctl.signal.aborted) return; // 新しい検索に置き換えられた
      // サーバーが返す日本語メッセージを優先 (ofetchの生メッセージは見にくいので捨てる)
      const msg = (e as { data?: { error?: string } } | null)?.data?.error;
      error.value = msg ?? "エラーが発生しました。URLを確認して再度お試しください";
    } finally {
      // 新しい検索が始まっている場合は loading を触らない
      if (controller === ctl) {
        loading.value = false;
        controller = null;
      }
    }
  }

  return { url, loading, error, data, results, gotCount, pendingCount, pasteUrl, check };
}