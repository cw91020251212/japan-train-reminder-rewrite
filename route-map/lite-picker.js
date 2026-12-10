(() => {
  const frame = document.querySelector('#rail-map-frame');
  if (!frame) return;

  const embedded = window.parent !== window;
  if (!embedded) document.body.classList.add('has-back');
  const params = new URLSearchParams(location.search);
  if (!params.has('select')) params.set('select', 'destination');
  params.set('geometry', params.get('geometry') === 'site' ? 'site' : 'official');
  params.set('v', params.get('layout') === 'map-first' ? 'route-choice-v1' : 'simple-journey-v1');
  // Only an empty embedded journey gets staged picking; endpoint edits stay intact.
  if (embedded && !['origin', 'destination', 'fixedOrigin', 'originIds', 'destinationIds'].some(key => params.has(key))) params.set('picker', 'journey');
  if (!embedded) params.set('wrapperBack', '1');

  const mapUrl = new URL('./index.html', location.href);
  mapUrl.search = params.toString();
  let parentFullscreen = false;

  function postFullscreen(on) {
    frame.contentWindow?.postMessage({ type: 'jtr-map-fullscreen', on }, location.origin);
  }

  frame.addEventListener('load', () => postFullscreen(parentFullscreen));
  // Initial child navigation must not create an invisible joint-history Back step.
  frame.contentWindow.location.replace(mapUrl.href);

  window.addEventListener('message', (event) => {
    if (event.origin !== location.origin) return;

    if (event.source === window.parent) {
      if (event.data?.type === 'jtr-map-first-reset' || event.data?.type === 'jtr-map-first-resume') {
        frame.contentWindow?.postMessage({type:event.data.type}, location.origin);
        return;
      }
      if (event.data?.type === 'jtr-map-rejected') {
        frame.contentWindow?.postMessage({ type: 'jtr-map-rejected' }, location.origin);
        return;
      }
      if (event.data?.type !== 'jtr-map-fullscreen') return;
      parentFullscreen = event.data.on === true;
      postFullscreen(parentFullscreen);
      return;
    }
    if (event.source !== frame.contentWindow) return;

    if (event.data?.type === 'jtr-map-fullscreen') {
      parentFullscreen = event.data.on === true;
      if (embedded) window.parent.postMessage({ type: 'jtr-map-fullscreen', on: parentFullscreen }, location.origin);
      return;
    }
    if (event.data?.type === 'jtr-map-destination') {
      if (embedded) {
        window.parent.postMessage(event.data, location.origin);
        return;
      }
      try {
        sessionStorage.setItem('jtr.mapSelection', JSON.stringify(event.data.selection));
        location.assign(new URL('../?railmap_apply=1', location.href).href);
      } catch {
        // The embedded map remains usable even if standalone storage is unavailable.
      }
      return;
    }
    if (event.data?.type === 'jtr-map-close') {
      if (embedded) window.parent.postMessage({ type: 'jtr-map-close' }, location.origin);
      else location.assign(new URL('../', location.href).href);
    }
  });
})();
