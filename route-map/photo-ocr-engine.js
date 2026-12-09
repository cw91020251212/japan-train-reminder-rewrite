(() => {
  'use strict';
  const root = globalThis;
  const MAX_SIDE = 2000;
  const MAX_PIXELS = 4000000;

  function dimensions(width, height) {
    if (![width, height].every(Number.isFinite) || width <= 0 || height <= 0) {
      throw new Error('圖片尺寸無效，請試 JPG、PNG 或 WebP。');
    }
    const scale = Math.min(2, Math.max(1, 1600 / Math.max(width, height)), MAX_SIDE / Math.max(width, height), Math.sqrt(MAX_PIXELS / (width * height)));
    return { width: Math.max(1, Math.floor(width * scale)), height: Math.max(1, Math.floor(height * scale)) };
  }

  function canvas(width, height) {
    if (typeof root.OffscreenCanvas === 'function') return new root.OffscreenCanvas(width, height);
    const result = document.createElement('canvas');
    result.width = width;
    result.height = height;
    return result;
  }

  async function prepare(source) {
    let image;
    let url;
    try {
      if (typeof root.createImageBitmap === 'function') {
        image = await root.createImageBitmap(source);
      } else if (typeof document !== 'undefined') {
        url = URL.createObjectURL(source);
        image = await new Promise((resolve, reject) => {
          const element = new Image();
          element.onload = () => resolve(element);
          element.onerror = () => reject(new Error('未能解碼圖片，請試 JPG、PNG 或 WebP。'));
          element.src = url;
        });
      } else {
        throw new Error('此瀏覽器未能解碼圖片，請試較新的瀏覽器。');
      }
      const size = dimensions(image.width || image.naturalWidth, image.height || image.naturalHeight);
      const result = canvas(size.width, size.height);
      const ctx = result.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('未能準備票面影像，請再試一張。');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, size.width, size.height);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(image, 0, 0, size.width, size.height);
      return result;
    } finally {
      image?.close?.();
      if (url) URL.revokeObjectURL(url);
    }
  }

  // A second, non-binary pass only: retain antialiasing and faint character strokes.
  // Histogram stretching is bounded, and never applied to the first/color pass.
  function contrast(source) {
    const ctx = source.getContext('2d', { willReadFrequently: true });
    const pixels = ctx.getImageData(0, 0, source.width, source.height);
    const data = pixels.data;
    const histogram = new Uint32Array(256);
    for (let i = 0; i < data.length; i += 4) {
      const gray = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
      histogram[gray]++;
    }
    const total = data.length / 4;
    const quantile = (fraction) => {
      let count = 0;
      for (let i = 0; i < 256; i++) {
        count += histogram[i];
        if (count >= total * fraction) return i;
      }
      return 255;
    };
    const low = quantile(0.005);
    const high = quantile(0.995);
    const span = high - low;
    // At most 3x contrast gain; avoid amplifying near-blank sensor noise.
    const gain = span >= 12 && span < 200 ? Math.min(3, 240 / span) : 1;
    for (let i = 0; i < data.length; i += 4) {
      const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      const value = gain === 1 ? gray : Math.max(0, Math.min(255, (gray - low) * gain + 8));
      data[i] = data[i + 1] = data[i + 2] = value;
      data[i + 3] = 255;
    }
    ctx.putImageData(pixels, 0, 0);
    return source;
  }

  function evidence(result) {
    const words = Array.isArray(result?.lines) ? result.lines.flat() : [];
    let weight = 0;
    let good = 0;
    for (const word of words) {
      const confidence = Number(word?.confidence);
      const length = String(word?.text || '').replace(/\s/g, '').length;
      if (Number.isFinite(confidence)) {
        weight += Math.min(length, 32) * Math.max(0, Math.min(1, confidence));
        if (confidence >= 0.75 && length >= 2) good += Math.min(length, 32);
      }
    }
    return { score: good + weight * 0.1, weak: !good || Number(result?.confidence) < 0.65 };
  }

  async function recognizePP(engine, source) {
    const image = await prepare(source);
    try {
      const first = await engine.recognize(image);
      const quality = evidence(first);
      if (!quality.weak) return first;
      try {
        const second = await engine.recognize(contrast(image));
        return evidence(second).score > quality.score ? second : first;
      } catch {
        // A valid first result remains usable if the optional second pass fails.
        return first;
      }
    } finally {
      image.width = image.height = 1;
    }
  }

  async function fetchLocalBuffer(url, options = {}) {
    const target = new URL(url, root.location.href);
    if (target.origin !== root.location.origin) throw new Error('OCR 模型只可由此網站載入。');
    let lastError;
    for (let attempt = 0; attempt < 2; attempt++) {
      const controller = new AbortController();
      const abort = () => controller.abort();
      if (options.signal?.aborted) throw new DOMException('已取消辨識', 'AbortError');
      options.signal?.addEventListener('abort', abort, { once: true });
      const timer = setTimeout(abort, 25000);
      let retryable = true;
      try {
        const response = await fetch(target.href, { signal: controller.signal, credentials: 'same-origin' });
        if (!response.ok) {
          retryable = response.status === 408 || response.status === 429 || response.status >= 500;
          throw new Error(`本機 OCR 模型未能載入（HTTP ${response.status}）。請檢查網絡後再試。`);
        }
        return await response.arrayBuffer();
      } catch (error) {
        lastError = error;
        if (options.signal?.aborted) throw new DOMException('已取消辨識', 'AbortError');
        if (!retryable || attempt === 1) throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener('abort', abort);
      }
      await new Promise((resolve) => setTimeout(resolve, 350));
    }
    throw lastError;
  }

  root.RailPhotoOCR = Object.freeze({ prepare, contrast, recognizePP, fetchLocalBuffer, dimensions });
})();

// Also used by the separate route-map Tesseract UI. Late initialization results
// can be disposed by the caller instead of leaving an abandoned live worker.
(() => {
  const bounded = (operation, timeoutMs, onLateValue) => new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      settled = true;
      reject(new Error('辨識逾時，請縮小圖片或檢查網絡後再試。'));
    }, timeoutMs);
    Promise.resolve(operation).then((value) => {
      if (settled) {
        if (onLateValue) Promise.resolve(onLateValue(value)).catch(() => {});
        return;
      }
      settled = true;
      clearTimeout(timer);
      resolve(value);
    }, (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(error);
    });
  });
  globalThis.RailPhotoOCR = Object.freeze({ ...globalThis.RailPhotoOCR, bounded });
})();
