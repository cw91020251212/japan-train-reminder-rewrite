(() => {
  'use strict';

  const assetRoot = new URL('../', document.currentScript?.src || window.location.href);
  const publicAsset = (path) => new URL(path, assetRoot).href;

  const byId = (id) => document.getElementById(id);
  const ui = {
    cameraButton: byId('photo-camera-button'),
    libraryButton: byId('photo-library-button'),
    cameraInput: byId('photo-camera-input'),
    libraryInput: byId('photo-library-input'),
    status: byId('photo-status'),
    results: byId('photo-results'),
    rawDetails: byId('photo-raw-details'),
    rawText: byId('photo-raw-text'),
  };

  let routes = [];
  let onSelectRoute = () => {};
  let busy = false;
  let workerPromise = null;
  let enginePromise = null;

  const asText = (value) => value == null ? '' : String(value);
  const normalize = (value) => asText(value)
    .normalize('NFKC')
    .toLocaleLowerCase()
    .replace(/[\s\p{P}\p{Z}]/gu, '')
    .replace(/駅/g, '');

  function setStatus(message) {
    ui.status.textContent = message;
  }

  function loadScript(path, available) {
    if (available()) return Promise.resolve(available());
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      const finish = (error) => {
        clearTimeout(timer);
        script.onload = script.onerror = null;
        if (error) { script.remove(); reject(error); }
        else resolve(available());
      };
      const timer = setTimeout(() => finish(new Error('本機 OCR 程式載入逾時，請檢查網絡後再試。')), 25000);
      script.src = publicAsset(path);
      script.async = true;
      script.onload = () => finish(available() ? null : new Error('本機 OCR 程式未能啟動。'));
      script.onerror = () => finish(new Error('無法載入本機 OCR 程式庫。'));
      document.head.append(script);
    });
  }

  function loadEngine() {
    if (window.RailPhotoOCR) return Promise.resolve(window.RailPhotoOCR);
    if (!enginePromise) {
      enginePromise = loadScript('route-map/photo-ocr-engine.js?v=20261209-ocr1', () => window.RailPhotoOCR)
        .catch((error) => { enginePromise = null; throw error; });
    }
    return enginePromise;
  }

  function loadTesseract() {
    if (window.Tesseract?.createWorker) return Promise.resolve(window.Tesseract);
    if (workerPromise) return workerPromise;
    workerPromise = loadScript('tesseract/tesseract.min.js', () => window.Tesseract?.createWorker && window.Tesseract).catch((error) => {
      workerPromise = null;
      throw error;
    });
    return workerPromise;
  }

  function matchRoutes(rawText) {
    const text = normalize(rawText);
    if (!text) return [];
    const candidates = [];
    for (const route of routes) {
      const lineName = asText(route.line);
      const company = asText(route.company);
      const lineTerms = [...new Set([lineName, lineName.replace(/(?:線|ライン|line)$/i, '')])]
        .map(normalize)
        .filter((term) => term.length >= 2);
      const lineHits = lineTerms.filter((term) => text.includes(term));
      const companyTerm = normalize(company);
      const companyHit = companyTerm.length >= 3 && text.includes(companyTerm);
      const stationHits = [];
      const seen = new Set();
      (route.stations || []).forEach((station, index) => {
        const name = asText(station?.name);
        const term = normalize(name);
        const key = `${index}\u001f${name}`;
        if (term.length >= 2 && text.includes(term) && !seen.has(key)) {
          seen.add(key);
          stationHits.push({ name, index });
        }
      });
      if (!lineHits.length && !stationHits.length) continue;
      candidates.push({
        route,
        lineMatched: lineHits.length > 0,
        companyMatched: companyHit,
        stationHits,
        score: lineHits.length * 8 + stationHits.length * 3 + (companyHit ? 1 : 0),
      });
    }
    return candidates.sort((a, b) => b.score - a.score || asText(a.route.line).localeCompare(asText(b.route.line), 'ja'));
  }

  function renderCandidates(matches, confidence) {
    ui.results.replaceChildren();
    if (!matches.length) {
      setStatus('未找到路線，請改用上方站名搜尋。');
      return;
    }
    const visible = matches.slice(0, 60);
    visible.forEach((match) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'photo-result';
      button.setAttribute('role', 'listitem');
      const title = document.createElement('strong');
      title.textContent = `${asText(match.route.line) || '未命名路線'} · ${asText(match.route.company)}`;
      const details = document.createElement('span');
      const cues = [];
      if (match.lineMatched) cues.push('照片文字與路線名相符');
      if (match.companyMatched) cues.push('照片文字與公司名相符');
      if (match.stationHits.length) cues.push(`辨識站名：${match.stationHits.map((station) => station.name).join('、')}`);
      details.textContent = cues.join('；');
      button.append(title, details);
      button.addEventListener('click', () => {
        onSelectRoute(match.route);
        setStatus(`已載入「${asText(match.route.line)} · ${asText(match.route.company)}」，請選擇起訖站。`);
      });
      ui.results.append(button);
    });
    const limitNote = matches.length > visible.length ? `（顯示前 ${visible.length} 條）` : '';
    const warning = confidence < 45 ? '照片文字信心較低，請核對原圖，勿只靠候選路線。' : '';
    setStatus(`${warning}找到 ${matches.length} 條候選路線，選一條查看站序${limitNote}。`);
  }

  async function recognize(file) {
    if (!file || busy) return;
    if (!file.type.startsWith('image/')) {
      setStatus('請選擇圖片檔。');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setStatus('相片超過 20 MB，為免手機記憶體不足，請先縮小圖片再試。');
      return;
    }
    busy = true;
    ui.cameraButton.disabled = true;
    ui.libraryButton.disabled = true;
    ui.results.replaceChildren();
    ui.rawDetails.hidden = true;
    setStatus('正在此裝置辨識日文路線圖；相片不會上傳或保存。首次載入辨識程式和日文模型可能要等一會。');
    let worker;
    let image;
    try {
      const engine = await loadEngine();
      image = await engine.bounded(engine.prepare(file), 30000, (late) => { late.width = late.height = 1; });
      const tesseract = await loadTesseract();
      worker = await engine.bounded(tesseract.createWorker('jpn', 1, {
        workerPath: publicAsset('tesseract/worker.min.js'),
        corePath: publicAsset('tesseract/'),
        langPath: publicAsset('tessdata/'),
        gzip: true,
        cacheMethod: 'none',
      }), 60000, (late) => late.terminate());
      if (tesseract.PSM?.SPARSE_TEXT) {
        await engine.bounded(worker.setParameters({
          tessedit_pageseg_mode: tesseract.PSM.SPARSE_TEXT,
          user_defined_dpi: '300',
        }), 5000);
      }
      const result = await engine.bounded(worker.recognize(image), 60000);
      const text = result?.data?.text || '';
      const confidence = Math.max(0, Math.min(100, Math.round(Number(result?.data?.confidence) || 0)));
      ui.rawText.textContent = text || '沒有讀到文字。';
      ui.rawDetails.hidden = false;
      renderCandidates(matchRoutes(text), confidence);
    } catch (error) {
      const message = error instanceof Error ? error.message : '未知錯誤';
      setStatus(`照片辨識未能完成（${message}）。相片沒有上傳；請改用文字搜尋或公司／路線篩選。`);
    } finally {
      if (image) image.width = image.height = 1;
      if (worker) {
        try { await worker.terminate(); } catch { /* The worker may already have stopped. */ }
      }
      busy = false;
      ui.cameraButton.disabled = false;
      ui.libraryButton.disabled = false;
      if (ui.cameraInput) ui.cameraInput.value = '';
      if (ui.libraryInput) ui.libraryInput.value = '';
    }
  }

  function init(options) {
    routes = Array.isArray(options?.routes) ? options.routes : [];
    onSelectRoute = typeof options?.onSelectRoute === 'function' ? options.onSelectRoute : () => {};
    if (!ui.cameraButton || !ui.libraryButton || !ui.cameraInput || !ui.libraryInput) return;
    ui.cameraButton.addEventListener('click', () => ui.cameraInput.click());
    ui.libraryButton.addEventListener('click', () => ui.libraryInput.click());
    ui.cameraInput.addEventListener('change', () => void recognize(ui.cameraInput.files?.[0]));
    ui.libraryInput.addEventListener('change', () => void recognize(ui.libraryInput.files?.[0]));
  }

  window.RailMapPhoto = { init };
})();
