<script setup lang="ts">
useHead({
  title: "プライバシーポリシー — Pixiv削除済みブックマーク復旧ツール",
  meta: [{ name: "description", content: "Pixiv削除済みブックマーク復旧ツールのプライバシーポリシーです。" }],
  link: [{ rel: "canonical", href: "https://pixivback.yexe.xyz/privacy" }],
});
</script>

<template>
  <main class="mx-auto max-w-[800px] px-6 pb-8 pt-18">
    <h1 class="text-[24px] font-bold leading-[1.35]">プライバシーポリシー</h1>
    <div class="mt-6 flex flex-col gap-5 text-[14px] leading-relaxed">
      <p>
        運営者は、本サービスの提供にあたり、個人情報の保護に関する法律 (以下「個人情報保護法」) を遵守し、本プライバシーポリシー (以下「本ポリシー」) に従って利用者の情報を取り扱います。
      </p>
      <section>
        <h2 class="mb-1.5 text-[15px] font-bold">第1条 (定義)</h2>
        <div class="flex flex-col gap-1.5">
          <p>個人情報とは、生存する個人に関する情報であって、氏名、住所、電子メールアドレス等により特定の個人を識別することができるもの、およびその情報のみでは識別できないが他の情報と容易に照合することができ、それにより特定の個人を識別することができるものをいいます。</p>
          <p>本サービスは、アカウント登録を伴わないサービスであるため、利用者から氏名・住所等の個人情報を直接的に収集する設計ではありません。</p>
        </div>
      </section>
      <section>
        <h2 class="mb-1.5 text-[15px] font-bold">第2条 (取得する情報)</h2>
        <div class="flex flex-col gap-1.5">
          <p>本サービスが取得または生成する情報は、以下のとおりです。</p>
          <p>・入力情報: ブックマークURL・作品IDは、削除済み作品の検出と復旧処理のためだけに使用し、サーバーには保存しません。</p>
          <p>・アクセス解析: Google アナリティクスを利用し、ページビュー、参照元、利用環境、国・地域等のアクセス情報を収集しています。</p>
          <p>・CDN・通信保護: 本サービスは Cloudflare を経由して配信されており、通信データ (IPアドレス・ユーザーエージェント等) は当該事業者が配信およびセキュリティのために処理します。</p>
          <p>・アクセスログ: 運営者のサーバーは、IPアドレス・ユーザーエージェント等を含むアクセスログを恒常的に記録しません。ただし、通信経路上の第三者サービス (CDN 等) により、各事業者のポリシーに従って一定期間記録される場合があります。</p>
        </div>
      </section>
      <section>
        <h2 class="mb-1.5 text-[15px] font-bold">第3条 (利用目的)</h2>
        <div class="flex flex-col gap-1.5">
          <p>運営者は、前条の情報を、以下の目的でのみ利用します。</p>
          <p>・本サービスの安定運営および不正アクセス対策のため</p>
          <p>・本サービスの動作上の障害の調査のため</p>
          <p>・アクセス状況の分析と本サービスの改善のため</p>
        </div>
      </section>
      <section>
        <h2 class="mb-1.5 text-[15px] font-bold">第4条 (第三者提供・外部送信)</h2>
        <div class="flex flex-col gap-1.5">
          <p>運営者は、法令に基づく場合を除き、利用者の情報を第三者に提供しません。ただし、本サービスは以下の外部サービスを利用しており、各事業者がそれぞれの機能のために情報を受け取り・処理します。</p>
          <p>・アクセス解析: Google アナリティクス (利用規約: <a href="https://marketingplatform.google.com/about/analytics/terms/jp/" target="_blank" rel="noopener" class="text-accent hover:underline">https://marketingplatform.google.com/about/analytics/terms/jp/</a>)</p>
          <p>・CDN: Cloudflare (利用規約: <a href="https://www.cloudflare.com/terms/" target="_blank" rel="noopener" class="text-accent hover:underline">https://www.cloudflare.com/terms/</a>)</p>
          <p>・復旧処理: 入力されたURLをもとに、pixiv、Danbooru・Gelbooru 等のミラーサイト、Wayback Machine へリクエストを送信します。表示する画像は本サービスのプロキシ経由で配信するため、利用者のIPアドレス等が元サイトに直接送信されることはありません。</p>
          <p>各事業者における情報の取り扱いの詳細は、各事業者のポリシーをご確認ください。</p>
        </div>
      </section>
      <section>
        <h2 class="mb-1.5 text-[15px] font-bold">第5条 (クッキーの取り扱い)</h2>
        <div class="flex flex-col gap-1.5">
          <p>本サービス自身は、利用者を識別するためにクッキーを設定しません。</p>
          <p>ただし、アクセス解析のために Google がクッキーを設定・利用する場合があります。クッキーはブラウザの設定から無効化・削除できます。また、Google アナリティクスによるデータ収集は、Google が提供するオプトアウト (<a href="https://tools.google.com/dlpage/gaoptout?hl=ja" target="_blank" rel="noopener" class="text-accent hover:underline">https://tools.google.com/dlpage/gaoptout?hl=ja</a>) で停止できます。</p>
        </div>
      </section>
      <section>
        <h2 class="mb-1.5 text-[15px] font-bold">第6条 (安全管理体制)</h2>
        <p>運営者は、取り扱う情報の漏えい、滅失、き損等を防止するため、通信の暗号化、取得する情報の最小化 (入力情報・アクセスログの不保持) 等の必要かつ適切な安全管理措置を講じます。外部サービス側での記録については、第4条をご確認ください。</p>
      </section>
      <section>
        <h2 class="mb-1.5 text-[15px] font-bold">第7条 (開示等の請求)</h2>
        <div class="flex flex-col gap-1.5">
          <p>本サービスは、個人情報保護法上の保有個人データに該当する情報を原則として保有しません。</p>
          <p>利用者ご自身の情報の取扱いに関する請求 (開示・訂正・利用停止・削除等) を希望される場合は、次条のお問い合わせ窓口までご連絡ください。運営者は、法令に従い、適切に対応します。</p>
        </div>
      </section>
      <section>
        <h2 class="mb-1.5 text-[15px] font-bold">第8条 (お問い合わせ窓口)</h2>
        <p>本ポリシーに関するお問い合わせ、および前条の請求は、Twitter (<a href="https://twitter.com/y__exe" target="_blank" rel="noopener" class="text-accent hover:underline">@y__exe</a>) までご連絡ください。</p>
      </section>
      <section>
        <h2 class="mb-1.5 text-[15px] font-bold">第9条 (本ポリシーの変更)</h2>
        <div class="flex flex-col gap-1.5">
          <p>運営者は、必要に応じて本ポリシーを変更することができます。</p>
          <p>変更後の本ポリシーは、本ページに表示された時点より効力を生じるものとします。重要な変更がある場合には、本サービス上でその旨を表示します。</p>
        </div>
      </section>
    </div>
    <NuxtLink to="/" class="mt-8 inline-block text-[13px] text-muted transition-colors hover:text-fg">← トップへ戻る</NuxtLink>
  </main>
</template>