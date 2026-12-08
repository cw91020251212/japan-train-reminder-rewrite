// Keep the existing picker mounted while browsing a single line. History ownership
// belongs to the root navigation controller, not the two nested picker frames.
(() => {
  'use strict';
  let dialog, frame, source;
  const send = name => window.dispatchEvent(new Event(`jtr:advanced-${name}`));
  function currentPicker() {
    return document.querySelector('.station-map-dialog iframe')?.contentDocument?.getElementById('rail-map-frame')?.contentWindow;
  }
  // The region chooser lives two iframe levels down. Keep its history in the host.
  window.JTRHistory?.bind('prefectures', open => {
    currentPicker()?.postMessage({type:'jtr-prefecture-state',open},location.origin);
  });
  window.addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== currentPicker() || event.data?.type !== 'jtr-prefectures') return;
    if (window.JTRHistory?.layers.includes('picker')) window.JTRHistory.observe('prefectures',event.data.open === true);
  });
  function open() {
    if (!source || source !== currentPicker() || dialog?.open) return;
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.dataset.jtrAdvanced = '1';
      dialog.setAttribute('aria-label', '單線站序');
      frame = document.createElement('iframe');
      frame.title = '按路線順序揀站';
      frame.src = './route-map/line-browser.html?from=picker';
      dialog.append(frame);
      dialog.addEventListener('cancel', e => { e.preventDefault(); send('back'); });
      document.body.append(dialog);
    }
    dialog.showModal(); send('open');
  }
  window.addEventListener('message', event => {
    if (event.origin !== location.origin) return;
    if (event.data?.type === 'jtr-open-advanced' && event.source === currentPicker()) {
      if (source !== event.source) { dialog?.remove(); dialog = frame = null; }
      source = event.source; open(); return;
    }
    if (!dialog?.open || event.source !== frame?.contentWindow) return;
    if (event.data?.type === 'jtr-advanced-back') send('back');
    if (event.data?.type === 'jtr-advanced-candidate' && source === currentPicker()) {
      source.postMessage({type:'jtr-advanced-candidate', candidate:event.data.candidate}, location.origin);
    }
    // Stay inside the browser if the selected identity is no longer available.
  });
  window.addEventListener('message', event => {
    if (!dialog?.open || event.origin !== location.origin || event.source !== currentPicker()) return;
    if (event.data?.type === 'jtr-advanced-applied') send('back');
    if (event.data?.type === 'jtr-advanced-rejected') frame.contentWindow.postMessage({type:'jtr-advanced-rejected'},location.origin);
  });
  window.addEventListener('jtr:advanced-show', open);
  window.addEventListener('jtr:advanced-close', () => {
    if (!dialog?.open) return;
    dialog.close(); send('closed');
    try { source?.document.querySelector('a[href="./line-browser.html"]')?.focus({preventScroll:true}); } catch { /* detached */ }
  });
  // Do not retain the old picker window or the advanced form after the journey form resets it.
  new MutationObserver(() => {
    if (!source || source === currentPicker()) return;
    dialog?.remove(); dialog = frame = source = null;
  }).observe(document.body, {childList:true, subtree:true});
})();
