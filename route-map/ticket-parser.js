/* Local OCR text interpretation only. No fare validity, stop pattern or itinerary inference. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RailTicketParser = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const text = (value) => value == null ? '' : String(value);
  const compact = (value) => text(value).normalize('NFKC').replace(/[\s\u200B-\u200D\uFEFF]+/gu, '');
  const normalizeStation = (value) => compact(value).replace(/(?:駅|ステーション)$/u, '').toLowerCase();
  const labels = {
    departure: /^(?:乗車駅|乗車地|出発駅|発駅|出発地|上車駅|DEPARTURESTATION|DEPARTURE|FROM)[:=]?/iu,
    arrival: /^(?:到着駅|下車駅|降車駅|着駅|到着地|目的地|ARRIVALSTATION|ARRIVAL|TO)[:=]?/iu,
  };
  const metadata = /^(?:経由|路線|経路|発行(?:箇所|駅|日|年月日)?|発売(?:箇所|駅|日)?|発券(?:箇所|駅|日)?|購入(?:駅|日)?|取扱(?:箇所|駅)?|領収|運賃|料金|合計|残額|チャージ|入金|利用履歴|ISSUED|ISSUE|VIA|ROUTE|FARE|TOTAL|BALANCE)/iu;
  const arrow = /(?:<->|↔|⇔|←|→|⇒|➝|➡|▶|►|▸|▷|->|〜|~)/u;
  const bidirectional = /(?:<->|↔|⇔|〜|~)/u;
  const zone = /(?:都区内|市内|山手線内)/u;
  const unique = (values, key = (v) => compact(v)) => [...new Map(values.map((v) => [key(v), v])).values()];

  const yenNumber = '(?:[1-9]\\d{0,4}|[1-9]\\d?,\\d{3})';
  const markedYen = `(?:¥${yenNumber}円?|${yenNumber}円)`;
  const amountLine = new RegExp(`^(?:普通乗車券|片道乗車券|乗車券)?(?:大人|おとな|成人|ADULT|小児|こども|子供|小人|CHILD|[大小](?=¥|\\d))?(?:普通運賃|運賃(?:額)?|券面額|金額|FARE)?[:=]?(${markedYen})(?:区間|均一|[-‐]?)$`, 'iu');
  const amountOrigin = new RegExp(`^(.+?)(?:(?:から|発|→|->)(${markedYen})(?:区間)?|(${markedYen})区間)$`, 'u');
  const nonFareAmount = /^(?:釣[銭り]|お釣り|おつり|預り|お預かり|預かり|お支払い|支払額|現金|合計|残額|チャージ|入金|デポジット|発行手数料|発売額|発券額|CHANGE|CASH|TENDERED|TOTAL|BALANCE)/iu;
  const specialFare = /割引|乗継|乗り継ぎ|連絡乗車券|企画|往復|回数|団体|無料|障害|乗継割引|補助|FREERIDE|DISCOUNT/u;
  const operators = /JR東日本|東日本旅客鉄道|JR東海|JR西日本|JR九州|近畿日本鉄道|近鉄|京浜急行電鉄|京急|越前鉄道|東京地下鉄|東京メトロ|大阪市高速電気軌道|大阪メトロ|OsakaMetro|ゆりかもめ|Yurikamome|南海|西武|京成(?:電鉄)?|都営地下鉄|北大阪急行|阪急|阪神|東急|小田急|相鉄|つくばエクスプレス|横浜市営地下鉄/giu;
  function fareDate(lines, reservation) {
    const candidates = reservation.travelDate ? [reservation.travelDate] : lines.filter((s) => /^(?:購入|発売|発券|発行)(?:日付|日時|年月日|日)?[:=]?\d{4}/u.test(s));
    const dates = unique(candidates.flatMap((s) => {
      const m = s.match(/(\d{4})[.\/年-](\d{1,2})[.\/月-](\d{1,2})(?!\d)/u);
      if (!m) return [];
      const iso = `${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`;
      return Number.isFinite(Date.parse(iso)) && new Date(iso).toISOString().slice(0,10) === iso ? [iso] : [];
    }));
    return dates.length === 1 ? dates[0] : null;
  }
  function fares(lines) {
    const values = [], explicitlyPriced = [];
    lines.forEach((line, i) => {
      if (nonFareAmount.test(line) || nonFareAmount.test(lines[i - 1] || '') && !/\d/u.test(lines[i - 1])) return;
      const origin = line.match(amountOrigin);
      const match = line.match(amountLine)?.[1] || origin?.[2] || origin?.[3];
      if (match) values.push(Number(match.replace(/[^\d]/g, '')));
      // A second price may indicate a different passenger, product or fee. Do not pick one.
      for (const m of line.matchAll(new RegExp(`(?<![\\d,])(${markedYen})(?![\\d,])`, 'gu'))) explicitlyPriced.push(Number(m[1].replace(/[^\d]/g, '')));
    });
    const distinct = [...new Set(explicitlyPriced)];
    return { yen: distinct.length === 1 && values.includes(distinct[0]) ? distinct[0] : null, conflict: distinct.length > 1 && values.length > 0 };
  }

  function stationRecords(options) {
    if (Array.isArray(options?.stations)) return options.stations;
    return (options?.routes || []).flatMap((route) => (route.stations || []).map((station, index) => ({
      ...station, company: route.company, line: route.line, pathId: route.id, lineIndex: index,
    })));
  }

  function matchStation(value, options = {}) {
    // City ticket zones are not central stations; do not erase municipality suffixes.
    if (zone.test(compact(value))) return [];
    const key = normalizeStation(value);
    if (!key) return [];
    return stationRecords(options).filter((station) => normalizeStation(station.name) === key);
  }

  function endpoint(value, role, lineIndex, evidence, options) {
    let name = compact(value).replace(/^[=:]+|[=:]+$/gu, '');
    // Only strip an explicitly marked time at the end, never arbitrary station parentheses.
    name = name.replace(/\(?\d{1,2}:\d{2}\)?(?:発|着)$/u, '');
    const time = name.match(/^(.*?)(?:発|着)\(?\d{1,2}:\d{2}\)?$/u);
    if (time) name = time[1];
    if (!name || /円|区間|乗車券|特急券|領収|発行|発売|経由|料金|運賃|自由席|指定席|号車|払戻|払い戻|取消/u.test(name)) return null;
    if (!/^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}々ヶーA-Za-z0-9()\[\]・.'-]{1,48}$/u.test(name)) return null;
    if (!/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}A-Za-z]/u.test(name)) return null;
    const isZone = zone.test(name);
    const matches = isZone ? [] : matchStation(name, options);
    return { role, printedText: text(value).trim(), normalizedText: name, type: isZone ? 'city-zone' : matches.length ? 'station' : 'unresolved',
      stationName: matches.length ? matches[0].name : null, matches, lineIndex, evidence, requiresConfirmation: true };
  }

  function classify(lines) {
    const joined = lines.join('\n');
    const combined = lines.some((s) => /乗車券[・+\/兼&]+(?:新幹線)?(?:指定席)?特急券|(?:新幹線)?特急券[・+\/兼&]+乗車券/u.test(s));
    const base = /乗車券/u.test(joined);
    const supplement = /特急券|急行券|グリーン券|指定席券|座席指定券|座席未指定券|ライナー券/u.test(joined);
    const receipt = /領収|RECEIPT/iu.test(joined);
    const ic = /(?:Suica|PASMO|ICOCA|TOICA|SUGOCA|Kitaca|manaca|nimoca|はやかけん|ICカード)/iu.test(joined);
    const product = joined.match(/都区内パス|のんびりホリデーSuicaパス|東京メトロ24時間券|TokyoSubwayTicket|KANSAITHRUPASS|KINTETSURAILPASS|JAPANRAILPASS|JR(?:EAST|WEST|KYUSHU)RAILPASS/iu)?.[0] || null;
    const pass = product || /フリーパス|周遊パス|定期券|一日(?:乗車)?券|1日(?:乗車)?券|回数券|青春18|JRRAILPASS/iu.test(joined);
    const guide = /EXご利用票|座席のご案内|座席案内|座席票|SEATINFORMATION/iu.test(joined);
    const confirmation = /予約[内內]容確認メール|予約確認(?:メール|画面)|予約[内內]容|予約詳細|RESERVATIONCONFIRMATION|BOOKINGCONFIRMATION/iu.test(joined);
    const qr = /QR(?:コード|-?TICKET)?|二次元バーコード|受取コード|引換券|利用開始前|利用中のチケット|このチケットの利用を開始|ACTIVATETICKETS/iu.test(joined);
    const noCheckout = !lines.some((s) => nonFareAmount.test(s));
    const fare = /\d{1,5}円(?:区間|均一)|金額式|金額券/u.test(joined) || !base && noCheckout && lines.some((s) => amountLine.test(s) || amountOrigin.test(s));
    // Document-purpose markers override ride-ticket words inside details, history or emails.
    const kind = /乗車駅証明書/u.test(joined) ? 'boarding-proof' : /整理券/u.test(joined) ? 'numbered-boarding-slip' : /精算券/u.test(joined) ? 'fare-adjustment' : /入場券/u.test(joined) ? 'admission' : receipt ? (ic ? 'ic-receipt' : 'receipt') : /履歴|残額/u.test(joined) || ic && /チャージ|入金/u.test(joined) ? 'ic-receipt' : guide ? 'reservation-guide' : confirmation ? 'reservation-confirmation' : /定期券|通勤定期/u.test(joined) ? 'commuter-pass' : pass ? 'pass' : qr ? 'digital-reference' : combined ? 'combined' : supplement ? 'supplement' : fare ? 'fare-only' : base ? 'base-fare' : 'unknown';
    // Exempt only unambiguous policy wording; unexplained refund/cancellation text fails closed.
    const refundText = joined.replace(/(?:払戻し?|払い戻し?|返金)(?:は)?(?:できません|不可|不能|しません)|NOREFUNDS?|NON[- ]?REFUNDABLE/giu, '');
    return { kind, product, mixed: base && supplement && !combined, refund: /払戻|払い戻|返金|取消|無効|REFUND|CANCELLED|VOID/iu.test(refundText), sample: /見本|サンプル|(?:^|[^A-Z])SAMPLE(?:[^A-Z]|$)/iu.test(joined), open: /往復|復路|往路|オープン|OPEN/iu.test(joined) };
  }

  function reservation(lines) {
    const fields = { trainName: [], departureTime: [], arrivalTime: [], travelDate: [], car: [], seat: [], seatClass: [] };
    for (const line of lines) {
      let m;
      if ((m = line.match(/^(?:列車名|列車|便名|TRAINNAME|TRAIN|SERVICE)[:=]?(.*)$/iu)) && m[1]) fields.trainName.push(m[1]);
      else if (/^(?:こだま|ひかり|のぞみ|はやぶさ|はやて|やまびこ|なすの|こまち|つばさ|とき|たにがわ|かがやき|はくたか|つるぎ|あさま|みずほ|さくら|スカイライナー|SKYLINER|KODAMA|HIKARI|NOZOMI)\d{1,4}号?$/iu.test(line)) fields.trainName.push(line);
      const timePatterns = { departureTime: /(?:発車時刻|出発時刻|発車時間|出発時間)[:=]?(\d{1,2}:\d{2})|\(?((?:\d{1,2}):\d{2})\)?発/gu,
        arrivalTime: /(?:到着時刻|到着時間)[:=]?(\d{1,2}:\d{2})|\(?((?:\d{1,2}):\d{2})\)?着/gu };
      if (!metadata.test(line)) for (const [key, regex] of Object.entries(timePatterns)) for (const hit of line.matchAll(regex)) {
        const value = hit[1] || hit[2]; const [hour, minute] = value.split(':').map(Number);
        if (hour < 24 && minute < 60) fields[key].push(value.padStart(5, '0'));
      }
      if ((m = line.match(/^(?:乗車年月日|乗車日|利用日|TRAVELDATE)[:=]?(\d{4}[./年-]\d{1,2}[./月-]\d{1,2}日?|\d{1,2}月\d{1,2}日)$/iu))) fields.travelDate.push(m[1]);
      if ((m = line.match(/(?:^|[^\d])(\d{1,2})号車/u))) fields.car.push(m[1]);
      if ((m = line.match(/(?:座席|席番)[:=]?(\d{1,2}[A-F])|(?:^|[^\d])(\d{1,2}[A-F])(?:席|番)/iu))) fields.seat.push(m[1] || m[2]);
      if ((m = line.match(/座席未指定|自由席|指定席|グリーン|グランクラス/u))) fields.seatClass.push(m[0]);
    }
    const candidates = Object.fromEntries(Object.entries(fields).map(([k, values]) => [k, unique(values)]));
    return { ...Object.fromEntries(Object.entries(candidates).map(([k, values]) => [k, values.length === 1 ? values[0] : null])), candidates, verified: false };
  }

  function parse(rawText, options = {}) {
    const raw = text(rawText);
    const rawLines = raw.normalize('NFKC').replace(/\r\n?/g, '\n').split('\n').filter((line) => compact(line));
    const lines = rawLines.map(compact);
    const classification = classify(lines);
    const endpoints = [];
    const segments = [];
    const warnings = [];
    const excluded = new Set();
    const consumed = new Set();
    const add = (value, role, index, evidence) => {
      const item = endpoint(value, role, index, evidence, options);
      if (item) endpoints.push(item);
      return item;
    };
    // Metadata values on a following line must never become standalone station hits.
    lines.forEach((line, index) => {
      if (!metadata.test(line)) return;
      excluded.add(index);
      if (/^(?:経由|路線|経路|発行(?:箇所|駅|日|年月日)?|発売(?:箇所|駅|日)?|発券(?:箇所|駅|日)?|VIA|ROUTE|ISSUED)[:=]?$/iu.test(line)) excluded.add(index + 1);
    });
    for (let i = 0; i < lines.length; i += 1) {
      if (excluded.has(i)) continue;
      const line = lines[i];
      const roles = ['departure', 'arrival'];
      // Header-before-values layout: both headers, then exactly two station cells.
      const headerRoles = roles.filter((role) => labels[role].test(line) && !line.replace(labels[role], ''));
      if (headerRoles.length && i + 3 < lines.length) {
        const first = headerRoles[0]; const second = first === 'departure' ? 'arrival' : 'departure';
        if (labels[second].test(lines[i + 1]) && !lines[i + 1].replace(labels[second], '') && !excluded.has(i + 2) && !excluded.has(i + 3)) {
          const a = endpoint(lines[i + 2], first, i + 2, 'header-values', options);
          const b = endpoint(lines[i + 3], second, i + 3, 'header-values', options);
          if (a && b && a.type !== 'unresolved' && b.type !== 'unresolved') {
            endpoints.push(a, b); [i, i + 1, i + 2, i + 3].forEach((n) => consumed.add(n)); i += 3; continue;
          }
        }
      }
      if (consumed.has(i)) continue;
      // Two labeled fields may be on the same OCR line; split only at full labels.
      const both = line.match(/^(?:乗車駅|乗車地|出発駅|発駅|FROM)[:=]?(.*?)(?:到着駅|下車駅|降車駅|着駅|TO)[:=]?(.+)$/iu);
      if (both && both[1]) { add(both[1], 'departure', i, 'label'); add(both[2], 'arrival', i, 'label'); consumed.add(i); continue; }
      let labeled = false;
      for (const role of roles) if (labels[role].test(line)) {
        const value = line.replace(labels[role], '');
        if (value) add(value, role, i, 'label');
        else if (lines[i + 1] && !excluded.has(i + 1) && !roles.some((r) => labels[r].test(lines[i + 1]))) {
          if (add(lines[i + 1], role, i + 1, 'label-next-line')) consumed.add(i + 1);
        }
        consumed.add(i); labeled = true; break;
      }
      if (labeled) continue;
      const fare = line.match(amountOrigin);
      if (fare && !amountLine.test(line)) {
        add(fare[1], 'departure', i, 'fare-origin'); consumed.add(i); continue;
      }
      if (/発$/u.test(line) && lines.some((s) => amountLine.test(s)) && matchStation(line.slice(0,-1), options).length) {
        add(line.slice(0,-1), 'departure', i, 'station-role-suffix'); consumed.add(i); continue;
      }
      const arrowMatch = line.match(arrow);
      if (arrowMatch) {
        const parts = line.split(arrow);
        if (parts.length !== 2) { warnings.push('multiple-arrow-row'); continue; }
        const left = parts[0] || (!consumed.has(i - 1) && !excluded.has(i - 1) ? lines[i - 1] : '');
        const right = parts[1] || (!excluded.has(i + 1) ? lines[i + 1] : '');
        const reverse = arrowMatch[0] === '←';
        const unordered = bidirectional.test(arrowMatch[0]);
        if (unordered) warnings.push('direction-not-printed');
        const a = add(left, unordered ? 'unassigned' : reverse ? 'arrival' : 'departure', i, 'arrow');
        const b = add(right, unordered ? 'unassigned' : reverse ? 'departure' : 'arrival', i, 'arrow');
        if (a && b) segments.push({ departure: reverse ? b : a, arrival: reverse ? a : b,
          direction: bidirectional.test(arrowMatch[0]) ? 'unspecified' : 'printed', evidence: 'arrow', lineIndex: i, usableForPlanning: false });
        consumed.add(i);
        if (!parts[0]) consumed.add(i - 1);
        if (!parts[1]) consumed.add(i + 1);
        continue;
      }
      const fromTo = line.match(/^(.+?)から(.+?)まで$/u);
      if (fromTo) {
        const a = add(fromTo[1], 'departure', i, 'from-to'); const b = add(fromTo[2], 'arrival', i, 'from-to');
        if (a && b) segments.push({ departure: a, arrival: b, direction: 'printed', evidence: 'from-to', lineIndex: i, usableForPlanning: false });
        consumed.add(i); continue;
      }
      // 発/着 without times: only full whitespace-bounded catalog cells, never substring splitting.
      const roleCells = rawLines[i].trim().split(/[\s\u200B-\u200D\uFEFF]+/u).filter(Boolean);
      if (roleCells.length === 2) {
        const cells = roleCells.map((cell) => compact(cell).match(/^(.+?)(発|着)$/u));
        if (cells.every((cell) => cell && matchStation(cell[1], options).length) && cells[0][2] !== cells[1][2]) {
          for (const cell of cells) add(cell[1], cell[2] === '発' ? 'departure' : 'arrival', i, 'station-role-suffix');
          consumed.add(i); continue;
        }
      }
      const timed = line.match(/^(.+?)\(?\d{1,2}:\d{2}\)?(発|着)$/u);
      if (timed && matchStation(timed[1], options).length) {
        add(timed[1], timed[2] === '発' ? 'departure' : 'arrival', i, 'station-time'); consumed.add(i); continue;
      }
      const nextTime = lines[i + 1]?.match(/^\(?\d{1,2}:\d{2}\)?(発|着)$/u);
      if (nextTime && !excluded.has(i + 1) && matchStation(line, options).length) {
        add(line, nextTime[1] === '発' ? 'departure' : 'arrival', i, 'station-next-time'); consumed.add(i); consumed.add(i + 1); continue;
      }
    }
    const endpointCandidates = unique(endpoints, (e) => `${e.role}:${normalizeStation(e.normalizedText)}`);
    const departures = endpointCandidates.filter((e) => e.role === 'departure');
    const arrivals = endpointCandidates.filter((e) => e.role === 'arrival');
    if (!segments.length && departures.length === 1 && arrivals.length === 1) segments.push({ departure: departures[0], arrival: arrivals[0], direction: 'printed', evidence: 'labels', usableForPlanning: false });
    const conflicting = warnings.includes('multiple-arrow-row') || departures.length > 1 || arrivals.length > 1 || segments.some((s) => s.departure.normalizedText === s.arrival.normalizedText);
    if (conflicting) warnings.push('conflicting-endpoints');
    if (classification.sample) warnings.push('sample-not-ticket');
    if (classification.refund) warnings.push('refund-cancelled-or-invalid');
    if (classification.mixed) warnings.push('mixed-ticket-components');
    if (classification.open) warnings.push('return-or-open-ticket');
    if (endpointCandidates.some((e) => e.type === 'city-zone')) warnings.push('city-zone-not-station');
    if (endpointCandidates.some((e) => e.type === 'unresolved')) warnings.push('unresolved-station-text');
    if (endpointCandidates.some((e) => e.matches.length > 1)) warnings.push('station-identity-needs-selection');
    if (classification.kind === 'supplement') warnings.push('supplement-not-base-fare');
    if (classification.kind === 'base-fare') warnings.push('base-fare-not-train-reservation');
    const scopeOnly = ['fare-only', 'pass', 'commuter-pass', 'admission', 'reservation-guide', 'receipt', 'ic-receipt', 'reservation-confirmation', 'boarding-proof', 'numbered-boarding-slip', 'fare-adjustment', 'digital-reference'].includes(classification.kind);
    if (scopeOnly) warnings.push('ticket-scope-not-itinerary');
    const blocked = conflicting || classification.sample || classification.refund || classification.mixed || classification.open || scopeOnly;
    segments.forEach((segment) => { segment.usableForPlanning = !blocked && segment.direction === 'printed' && segment.departure.type === 'station' && segment.arrival.type === 'station'; });
    const stationCandidates = endpointCandidates.flatMap((e) => e.matches.map((station) => ({ station, role: e.role, evidence: e.evidence, printedText: e.printedText, requiresConfirmation: true })));
    if (!classification.refund && !scopeOnly) lines.forEach((line, index) => {
      if (consumed.has(index) || excluded.has(index)) return;
      stationCandidates.push(...matchStation(line, options).map((station) => ({ station, role: 'unassigned', evidence: 'standalone-cell', printedText: line, requiresConfirmation: true })));
    });
    // A vanished arrow is recoverable only as TWO explicit user-selectable directions.
    // Preserve OCR whitespace for token boundaries; never dictionary-split contiguous Japanese.
    let directionChoices = [];
    const credibleRide = ['base-fare', 'supplement', 'combined'].includes(classification.kind);
    if (credibleRide && !blocked && !departures.length && !arrivals.length) {
      const unordered = segments.length === 1 && segments[0].direction === 'unspecified' && endpointCandidates.length === 2 && endpointCandidates.every((e) => e.type === 'station');
      if (unordered) directionChoices = [segments[0].departure, segments[0].arrival];
      else if (!segments.length && !endpointCandidates.length && !lines.some((line) => arrow.test(line) || Object.values(labels).some((label) => label.test(line)))) {
        const firstMetadata = lines.findIndex((line) => metadata.test(line));
        const limit = firstMetadata < 0 ? lines.length : firstMetadata;
        const pairs = [];
        const cells = [];
        for (let i = 0; i < limit; i += 1) {
          if (excluded.has(i) || consumed.has(i)) continue;
          const tokens = rawLines[i].trim().split(/[\s\u200B-\u200D\uFEFF]+/u).filter(Boolean);
          // A lone glyph between two exact names is NOT direction evidence (or a fare).
          // Never discard a Japanese word, multiple digits, a third name, a label or a time.
          const middleGlyph = tokens.length === 3 && /^[0-9|/›»•·]$/u.test(tokens[1]);
          const names = middleGlyph ? [tokens[0], tokens[2]] : tokens;
          const ticketHeading = tokens.length > 1 && ['乗車券','普通乗車券','片道乗車券'].includes(tokens[0]) && tokens.slice(1,-1).every(t => t === '普通列車');
          if (names.length === 2 && names.every((token) => matchStation(token, options).length)) {
            pairs.push(names.map((token) => endpoint(token, 'unassigned', i, middleGlyph ? 'unordered-station-glyph-row' : 'unordered-station-row', options)));
          } else if (ticketHeading && matchStation(tokens.at(-1), options).length) {
            // Skew can coalesce a printed title and a station cell; keep only as an unordered choice.
            cells.push({index:i,value:tokens.at(-1)});
          } else if (matchStation(lines[i], options).length) cells.push({ index: i, value: lines[i] });
        }
        if (pairs.length === 1 && !cells.length) directionChoices = pairs[0];
        else if (!pairs.length && cells.length === 2 && cells[1].index === cells[0].index + 1) directionChoices = cells.map((cell) => endpoint(cell.value, 'unassigned', cell.index, 'unordered-station-cells', options));
      }
      if (directionChoices.length === 2 && normalizeStation(directionChoices[0].stationName) !== normalizeStation(directionChoices[1].stationName)) {
        warnings.push('choose-travel-direction');
        for (const e of directionChoices) if (!stationCandidates.some((c) => normalizeStation(c.station.name) === normalizeStation(e.stationName))) stationCandidates.push(...e.matches.map((station) => ({ station, role: 'unassigned', evidence: e.evidence, printedText: e.printedText, requiresConfirmation: true })));
      } else directionChoices = [];
    }
    // An isolated known station is only a search suggestion, never an origin/destination.
    let query = '';
    if (lines.length === 1 && !consumed.has(0) && !excluded.has(0) && !classification.refund && !scopeOnly) {
      const matches = matchStation(lines[0], options);
      if (matches.length) query = matches[0].name;
    }
    const uniqueReservation = reservation(lines);
    if (Object.values(uniqueReservation.candidates).some((values) => values.length > 1)) warnings.push('conflicting-reservation-fields');
    const primary = options.primaryMatch;
    const ordinaryBase = classification.kind === 'base-fare' && !blocked && segments.length === 1 && segments[0].usableForPlanning;
    const primaryEvidence = { endpointsCorroborated: false, requiresRouteVerification: !ordinaryBase };
    if (primary) {
      // Primary geometry never invents a direction: both roles must also have independent text evidence.
      const agrees = (role, name) => name && endpointCandidates.some((e) => e.role === role && e.type === 'station' && normalizeStation(e.stationName) === normalizeStation(name));
      primaryEvidence.endpointsCorroborated = !blocked && !endpointCandidates.some((e) => e.type !== 'station') && agrees('departure', primary.departureStation) && agrees('arrival', primary.arrivalStation);
      if (!primaryEvidence.endpointsCorroborated && (primary.departureStation || primary.arrivalStation)) { warnings.push('primary-endpoints-not-corroborated'); primaryEvidence.requiresRouteVerification = true; }
      if (primaryEvidence.endpointsCorroborated) {
        primaryEvidence.requiresRouteVerification = ordinaryBase ? primary.requiresRouteVerification === true : true;
        for (const key of ['trainName', 'departureTime', 'arrivalTime', 'travelDate']) {
          // Preserve a printed field split across OCR boxes only if its exact normalized text is present.
          const value = primary[key];
          if (value && !uniqueReservation[key] && !uniqueReservation.candidates[key].length && compact(raw).toLowerCase().includes(compact(value).toLowerCase())) {
            uniqueReservation[key] = value; uniqueReservation.candidates[key] = [value];
          }
        }
      }
    }
    const fareZoneText = unique(lines.flatMap((line) => line.match(/\d{1,5}円区間/gu) || []));
    const money = ['base-fare','fare-only'].includes(classification.kind) ? fares(lines) : { yen: null, conflict: false };
    if (money.conflict) warnings.push('conflicting-fares');
    const adult = lines.some((s) => /大人|おとな|成人|ADULT|^大(?=¥|\d)/iu.test(s));
    const child = lines.some((s) => /小児|こども|子供|小人|CHILD|^小(?=¥|\d)/iu.test(s));
    const passenger = adult === child ? null : adult ? 'adult' : 'child';
    const fareOperators = unique([...lines.join('\n').matchAll(operators)].map((m) => m[0]), (s) => s.toLowerCase());
    const fareUse = money.yen && !classification.sample && !classification.refund && !classification.mixed && !classification.open && !conflicting && !warnings.includes('direction-not-printed') && !(adult && child) && !specialFare.test(lines.join('\n')) && !zone.test(lines.join('\n')) && !lines.some((s) => nonFareAmount.test(s)) && !uniqueReservation.trainName && !arrivals.length && !segments.length && !directionChoices.length
      ? 'amount' : null;
    const routeLabel = /^(?:経由|路線|経路|ROUTE|VIA)[:=]?/iu;
    const routeHints = lines.flatMap((line,i) => {
      if (!routeLabel.test(line)) return [];
      if (line.replace(routeLabel,'')) return [line];
      const next = lines[i+1];
      return next && !metadata.test(next) && !arrow.test(next) && !Object.values(labels).some(label => label.test(next)) ? [line.replace(/[:=]$/u,'')+':'+next] : [];
    });
    const result = { schemaVersion: 1, rawText: raw, normalizedText: lines.join('\n'), ticketKind: classification.kind,
      printedSegments: segments, endpointCandidates, stationCandidates, directionChoices, reservation: uniqueReservation,
      direction: segments.length === 1 && !blocked ? segments[0].direction : 'unspecified',
      warnings: unique(warnings), requiresConfirmation: true, blocked, query,
      fareZoneText: fareZoneText.length === 1 ? fareZoneText[0] : null,
      fareYen: money.yen, fareUse, farePassenger: passenger, fareOperators, fareDate: money.yen ? fareDate(lines, uniqueReservation) : null,
      primaryEvidence,
      routeHints,
      // Route text is retained but never interpreted as a separate travel endpoint.
    };
    result.interpretation = toInterpretation(result);
    return result;
  }

  function toInterpretation(result) {
    const lines = result.normalizedText.split('\n');
    const c = classify(lines); const raw = result.normalizedText;
    // Never infer an operator from a station catalog, a train name or a generic ticket term.
    const operator = result.fareOperators?.[0] || null;
    const jr = ['JR東日本', 'JR東海'].includes(operator);
    const rules = [];
    const addRule = (id, condition) => { if (condition) rules.push(id); };
    addRule('base-03', jr && ['base-fare', 'combined'].includes(c.kind));
    addRule('base-01', jr && c.kind === 'fare-only');
    addRule('zone-01', jr && result.endpointCandidates.some((e) => e.type === 'city-zone'));
    addRule('zone-02', jr && /山手線内/u.test(raw));
    addRule('zone-04', jr && result.routeHints.length > 0);
    addRule('limited-01', jr && c.kind === 'supplement' && !/新幹線/u.test(raw));
    addRule('limited-02', jr && /自由席特急券/u.test(raw));
    addRule('limited-04', operator === 'JR東日本' && /座席未指定券/u.test(raw));
    addRule('shinkansen-01', jr && /新幹線/u.test(raw) && ['combined', 'supplement'].includes(c.kind));
    addRule('private-01', /^(?:近鉄|近畿日本鉄道)$/u.test(operator || '') && ['supplement', 'combined'].includes(c.kind));
    addRule('smart-01', c.kind === 'reservation-guide' && /EXご利用票/u.test(raw));
    addRule('smart-03', /えきねっと/u.test(raw) && ['receipt', 'reservation-confirmation'].includes(c.kind));
    addRule('smart-04', c.kind === 'reservation-guide' && /座席票/u.test(raw) && /えきねっと|新幹線eチケット/u.test(raw));
    addRule('pass-01', c.kind === 'pass' && /都区内パス|のんびりホリデーSuicaパス|JAPANRAILPASS/iu.test(c.product || ''));
    addRule('commute-02', operator === 'JR東日本' && c.kind === 'commuter-pass');
    addRule('ic-04', c.kind === 'ic-receipt' && /Suica|PASMO/iu.test(raw) && /履歴|残額/u.test(raw));
    addRule('ic-03', c.kind === 'ic-receipt' && /PASMO/iu.test(raw) && /領収|チャージ|入金/u.test(raw));
    addRule('other-01', operator === 'JR東日本' && c.kind === 'admission');
    addRule('other-02', operator === '京急' && c.kind === 'fare-adjustment');
    addRule('other-03', operator === '越前鉄道' && c.kind === 'numbered-boarding-slip');
    addRule('other-04', operator === 'JR東日本' && c.kind === 'boarding-proof');
    addRule('digital-01', ['南海', '西武', '近鉄', '近畿日本鉄道'].includes(operator) && c.kind === 'digital-reference' && /QR|二次元バーコード/iu.test(raw));
    addRule('digital-02', operator === '西武' && c.kind === 'digital-reference' && /利用開始前|利用中のチケット|このチケットの利用を開始/u.test(raw));
    const kindMap = { 'base-fare': 'ticket', supplement: 'ticket', combined: 'ticket', 'fare-only': 'ticket', pass: 'pass', 'commuter-pass': 'pass', admission: 'entry_ticket', 'reservation-guide': 'seat_information', 'reservation-confirmation': 'reservation_confirmation', receipt: 'receipt', 'ic-receipt': /領収|RECEIPT/iu.test(raw) ? 'receipt' : 'usage_history', 'boarding-proof': 'boarding_proof', 'numbered-boarding-slip': 'boarding_proof', 'fare-adjustment': 'fare_adjustment', 'digital-reference': 'digital_ticket_screen', unknown: 'unknown' };
    const documentKind = kindMap[c.kind] || 'unknown';
    const entitlements = [];
    const addEntitlement = (kind, documentLink, ids = rules) => entitlements.push({ id: `e${entitlements.length + 1}`, kind, documentLink, ruleIds: [...ids], readStatus: 'observed' });
    if (['base-fare', 'fare-only', 'combined'].includes(c.kind)) addEntitlement('base-fare', 'contains', rules.filter((id) => /^(?:base|shinkansen|private)-/u.test(id)));
    if (['supplement', 'combined'].includes(c.kind)) addEntitlement(/特急/u.test(raw) ? 'limited-express' : /グリーン/u.test(raw) ? 'green-car' : 'seat-supplement', 'contains', rules.filter((id) => /^(?:limited|shinkansen|private)-/u.test(id)));
    if (c.kind === 'pass') addEntitlement('area-pass', 'contains');
    if (c.kind === 'commuter-pass') addEntitlement('commuter-range', 'contains');
    if (c.kind === 'admission') addEntitlement('entry-only', 'contains');
    // Receipt/payment links never assert that the printed fare entitlement is contained in this document.
    if (['receipt', 'ic-receipt', 'reservation-guide', 'reservation-confirmation'].includes(c.kind)) {
      const link = documentKind === 'receipt' ? 'receipt-for' : 'describes';
      if (/乗車券/u.test(raw)) addEntitlement('base-fare', link);
      if (/特急券/u.test(raw)) addEntitlement('limited-express', link);
      if (['reservation-guide', 'reservation-confirmation'].includes(c.kind) && !entitlements.length) addEntitlement('reservation', 'describes');
    }
    const areaNames = unique(result.endpointCandidates.filter((e) => e.type === 'city-zone').map((e) => e.normalizedText));
    const travelArea = areaNames.length || ['pass', 'commuter-pass'].includes(c.kind) ? {
      kind: c.kind === 'pass' ? 'pass-scope' : c.kind === 'commuter-pass' ? 'commuter-range' : 'city-zone-endpoints',
      names: areaNames, entitlementIds: entitlements.filter((e) => ['base-fare', 'area-pass', 'commuter-range'].includes(e.kind)).map((e) => e.id),
      ruleIds: rules.filter((id) => /^(?:zone|pass|commute)-/u.test(id)), readStatus: areaNames.length ? 'observed' : 'unknown',
    } : null;
    const ep = (e) => e ? { role: e.role, printedText: e.printedText, normalizedText: e.normalizedText, type: e.type, stationName: e.stationName, evidence: e.evidence, readStatus: 'observed' } : null;
    const segmentLinks = entitlements.length === 1 ? [entitlements[0].id] : [];
    const segments = result.printedSegments.map((segment) => ({ from: ep(segment.departure), to: ep(segment.arrival), direction: segment.direction,
      routeRaw: [...result.routeHints], entitlementIds: [...segmentLinks], evidence: segment.evidence, usableForPlanning: false }));
    if (!segments.length && result.endpointCandidates.length === 1) {
      const e = result.endpointCandidates[0];
      segments.push({ from: e.role === 'departure' ? ep(e) : null, to: e.role === 'arrival' ? ep(e) : null, direction: e.role === 'unassigned' ? 'unspecified' : 'printed', routeRaw: [...result.routeHints], entitlementIds: [...segmentLinks], evidence: e.evidence, usableForPlanning: false });
    }
    const reservation = { ...result.reservation, candidates: Object.fromEntries(Object.entries(result.reservation.candidates).map(([k, v]) => [k, [...v]])),
      readStatus: Object.fromEntries(Object.keys(result.reservation.candidates).map((k) => [k, result.reservation[k] !== null ? 'observed' : 'unknown'])) };
    return { version: 1, document: { kind: documentKind, ruleIds: unique(rules), operator, productName: c.product, readStatus: documentKind === 'unknown' ? 'unknown' : 'observed' },
      entitlements, travelArea, segments, reservation,
      exceptions: result.warnings.map((code) => ({ code,
        ruleIds: rules.filter((id) => code === 'city-zone-not-station' ? /^zone-/u.test(id) : code === 'supplement-not-base-fare' ? /^(?:limited|private|shinkansen)-/u.test(id) : code === 'base-fare-not-train-reservation' ? id === 'base-03' : code === 'ticket-scope-not-itinerary' ? /^(?:smart|pass|commute|ic|other|digital)-/u.test(id) : false),
        evidence: code === 'sample-not-ticket' ? lines.filter((line) => /見本|サンプル|SAMPLE/iu.test(line)) : code === 'refund-cancelled-or-invalid' ? lines.filter((line) => /払戻|払い戻|返金|取消|無効|REFUND|CANCELLED|VOID/iu.test(line)) : [],
      })), journey: null, rideStatus: 'unverified' };
  }

  function rankRoutes(result, routes = []) {
    if (!result || result.blocked && !['fare-only', 'pass'].includes(result.ticketKind)) return [];
    const endpoints = result.endpointCandidates || [];
    return routes.flatMap((route) => {
      // Existing Skyliner safety: shared JR station names cannot make a Skyliner route.
      if (/スカイライナー|SKYLINER/iu.test(result.rawText) && !/京成|KEISEI/iu.test(text(route.company))) return [];
      const stationHits = [];
      (route.stations || []).forEach((station, index) => {
        for (const e of endpoints) if (e.type === 'station' && normalizeStation(station.name) === normalizeStation(e.stationName)) stationHits.push({ name: station.name, index, role: e.role, evidence: e.evidence });
      });
      if (!stationHits.length) return [];
      const paired = stationHits.some((s) => s.role === 'departure') && stationHits.some((s) => s.role === 'arrival');
      return [{ route, stationHits, score: (paired ? 20 : 0) + stationHits.length * 3, requiresConfirmation: true,
        usableForPlanning: false, lineMatched: false, companyMatched: false }];
    }).sort((a, b) => b.score - a.score || text(a.route.line).localeCompare(text(b.route.line), 'ja'));
  }

  function toLegacyMatch(result) {
    const unsafeFare = result.warnings.some((w) => ['refund-cancelled-or-invalid', 'mixed-ticket-components', 'conflicting-endpoints', 'return-or-open-ticket', 'direction-not-printed', 'sample-not-ticket'].includes(w));
    const directed = !result.printedSegments.length || result.printedSegments.every((s) => s.direction === 'printed');
    const permitted = directed && (!result.blocked || result.ticketKind === 'fare-only' && !unsafeFare);
    const singular = (role) => {
      const values = result.endpointCandidates.filter((e) => e.role === role);
      return permitted && values.length === 1 ? values[0] : null;
    };
    const departure = singular('departure');
    const arrival = result.blocked ? null : singular('arrival');
    return { query: !result.blocked && directed ? arrival?.stationName || result.query || '' : '', selected: null,
      departureStation: departure?.stationName || null, departureStationText: departure?.printedText || null,
      arrivalStation: arrival?.stationName || null, arrivalStationText: arrival?.printedText || null,
      ...Object.fromEntries(['trainName', 'departureTime', 'arrivalTime', 'travelDate'].map((key) => [key, result.reservation[key]])),
      routeHint: result.routeHints.length === 1 ? result.routeHints[0] : null,
      ticketKind: result.ticketKind === 'fare-only' ? 'fare-zone' : arrival ? 'destination' : 'unknown',
      fareZoneText: result.fareZoneText, fareYen: result.fareYen, rawText: result.rawText, requiresRouteVerification: result.primaryEvidence.requiresRouteVerification,
      requiresConfirmation: true, ticketDetails: result, warnings: result.warnings };
  }
  return { normalizeStation, matchStation, parse, rankRoutes, toLegacyMatch, toInterpretation };
});
