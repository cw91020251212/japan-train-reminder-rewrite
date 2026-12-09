/* Chrome only for the chosen journey, never for the picker or the line diagram. */
(function () {
  'use strict';
  function attach(map, view) {
    const canvas = map.getContainer();
    const zoom = map.zoomControl?.getContainer();
    if (zoom) {
      for (const [selector, label] of [['.leaflet-control-zoom-in','放大地圖'],['.leaflet-control-zoom-out','縮細地圖']]) {
        const a = zoom.querySelector(selector); if (!a) continue;
        a.title = label; a.setAttribute('aria-label', label);
        // The bundled Leaflet uses a span for each symbol; only the span gets
        // the small visual tile. The original 44px interactive link stays intact.
      }
    }
    const control = map.attributionControl, bar = control?.getContainer();
    if (!bar || !view.contains(canvas)) return;
    // Reparent the live control, not a copy: adding/removing a layer continues
    // to update its provider links in place. Leaflet's own credit is in licenses.
    control.setPrefix(false);
    bar.classList.add('journey-credit-strip');
    bar.setAttribute('role','group'); bar.setAttribute('aria-label','地圖來源');
    canvas.after(bar);
  }
  window.JTRJourneyMapChrome = {attach};
})();
