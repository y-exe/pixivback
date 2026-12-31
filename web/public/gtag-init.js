// Google Analytics (gtag.js) の初期化。
// CSPのscript-srcから'unsafe-inline'を外すため、従来のインラインスニペットを外部ファイルにした。
// dataLayer初期化を読み込み順で保証するため async にはせず、gtag/js の script より先に置く。
window.dataLayer = window.dataLayer || [];
function gtag() {
  dataLayer.push(arguments);
}
gtag("js", new Date());
gtag("config", "GTM-P9ZSXZRM");