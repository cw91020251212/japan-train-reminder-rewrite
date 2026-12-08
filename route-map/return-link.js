// Document navigation only. Embedded views request a one-layer return from their host.
(() => {
  const link = document.querySelector('.page-back, .back-link, #lite-back');
  if (!link) return;
  const child = window.parent !== window && new URLSearchParams(location.search).get('from') === 'picker';
  if (child) {
    document.documentElement.dataset.fromPicker = "1";
    link.setAttribute('aria-label','返回選站地圖'); link.title='返回選站地圖'; link.textContent='← 返回地圖';
    link.addEventListener('click', e => { e.preventDefault(); window.parent.postMessage({type:'jtr-advanced-back'},location.origin); });
    return;
  }
  if (window.parent !== window || !document.referrer) return;
  const from = new URL(document.referrer);
  const root = new URL('../', location.href);
  if (from.origin !== location.origin || !from.pathname.startsWith(root.pathname)) return;
  link.setAttribute('aria-label','返回上一頁'); link.title='返回上一頁';
  link.addEventListener('click', e => { if (history.length>1) { e.preventDefault(); history.back(); } });
})();
