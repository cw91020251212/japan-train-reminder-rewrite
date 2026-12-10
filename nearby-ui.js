/* React is supplied by the existing reminder. Only station identities go back to it. */
window.JTRNearbyView = function (React, getRows) {
  'use strict';
  const h = React.createElement;
  const idle = {phase: 'idle'};
  const errors = {
    denied: '未有定位權限。可以直接用地圖揀站，或者到瀏覽器設定允許定位再試。',
    weak: '定位誤差太大，未能分辨你喺邊個站。可以手動揀站，或者去近出口再試。',
    timeout: '暫時收唔到位置。可以直接用地圖揀站，唔使等。',
    unavailable: '手機未能提供位置。可以直接用地圖揀站。'
  };
  const services = group => {
    const unique = new Map();
    for (const row of group.rows) {
      const label = [row.company, row.line].join(' · ');
      if (!unique.has(label)) unique.set(label, row);
    }
    return [...unique.values()];
  };
  const metres = value => `${Math.round(value)} 米`;
  return function NearbyStation({onChoose, disabled, mapOpen}) {
    const [view, set] = React.useState(idle);
    const [expanded, expand] = React.useState(null);
    const section = React.useRef(null), watch = React.useRef(null), revision = React.useRef(0);
    const stop = React.useCallback(() => {
      revision.current++;
      if (watch.current) watch.current();
      watch.current = null;
    }, []);
    const reset = React.useCallback(() => { stop(); set(idle); expand(null); }, [stop]);
    React.useEffect(() => stop, [stop]);
    React.useEffect(() => { if (mapOpen || disabled) reset(); }, [mapOpen, disabled, reset]);
    const active = view.phase !== 'idle';
    React.useEffect(() => {
      if (!active) return;
      const region = section.current?.closest('[data-jtr-japan]');
      function hide() { if (document.hidden || region?.hidden) reset(); }
      const observer = new MutationObserver(hide);
      if (region) observer.observe(region, {attributes: true, attributeFilter: ['hidden']});
      document.addEventListener('visibilitychange', hide);
      window.addEventListener('pagehide', reset);
      hide();
      return () => { observer.disconnect(); document.removeEventListener('visibilitychange', hide); window.removeEventListener('pagehide', reset); };
    }, [active, reset]);
    function start() {
      stop(); expand(null); set({phase: 'seeking'});
      const version = revision.current;
      const present = () => version === revision.current && section.current?.isConnected &&
        !document.hidden && !section.current.closest('[data-jtr-japan]')?.hidden;
      const deniedFrame = document.permissionsPolicy || document.featurePolicy;
      if (deniedFrame?.allowsFeature && !deniedFrame.allowsFeature('geolocation')) {
        const embedded = window.top !== window.self;
        set({phase:'error', openOutside:embedded, message:embedded ? '呢個預覽視窗未開放定位。可以獨立開啟再試，或者用地圖揀站。' : errors.denied}); return;
      }
      try {
        watch.current = window.JTRNearby.locate({geo: navigator.geolocation,
          onProgress: fix => { if (present()) set({phase:'seeking', accuracy:fix.accuracy}); },
          onResult: fix => {
            if (!present()) return;
            const groups = window.JTRNearby.rank(fix, getRows());
            set({phase: 'results', groups, accuracy: fix.accuracy});
          },
          onError: error => { if (present()) set({phase:'error', message: errors[error.code] || errors.unavailable}); }
        });
      } catch (_) { if (present()) set({phase:'error', message:errors.unavailable}); }
    }
    function choose(row, defer = false) { reset(); onChoose(row, defer); }
    const seeking = view.phase === 'seeking', results = view.phase === 'results';
    const label = view.phase === 'idle' ? '定位我喺邊個站' : seeking ? '定位中…' : '重新定位';
    let status = '';
    if (seeking) status = view.accuracy == null ? '正在搵你附近嘅車站…' : `手機估算誤差約 ${metres(view.accuracy)}，等緊更準嘅位置…`;
    if (view.phase === 'error') status = view.message;
    if (results) status = view.groups.length ? `定位誤差約 ${metres(view.accuracy)}。對照站牌，撳你嘅上車站。` : `定位誤差約 ${metres(view.accuracy)}。附近搵唔到可選嘅日本車站，請用地圖揀站。`;
    return h('section', {className:'nearby-station', 'aria-label':'定位揀上車站', ref:section},
      h('button', {type:'button', className:'nearby-launch', 'data-nearby-start':'', disabled:disabled || seeking, onClick:start},
        h('svg', {width:22,height:22,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:2,'aria-hidden':true},
          h('circle',{cx:12,cy:12,r:7}),h('circle',{cx:12,cy:12,r:2}),h('path',{d:'M12 1v4m0 14v4M1 12h4m14 0h4'})),label),
      h('div', {role:'status', 'aria-live':'polite','data-nearby-status':'', className:'nearby-status'},status),
      view.openOutside && h('a',{className:'nearby-outside',href:'?open=jp',target:'_blank',rel:'noopener noreferrer'},'獨立開啟日本版'),
      seeking && h('button',{type:'button',className:'nearby-cancel','data-nearby-cancel':'',onClick:reset},'取消定位'),
      results && view.groups.map(group => {
        const options = services(group), key = group.rows[0].id, multi = options.length > 1, open = expanded === key;
        return h('div',{className:'nearby-group',key},
          h('button',{type:'button',className:'nearby-choice','data-nearby-station':group.name,'aria-expanded':multi ? open : undefined,
            onClick:() => multi ? expand(open ? null : key) : choose(options[0])},
            h('span',{className:'nearby-title'},h('strong',null,group.name),h('span',null,`約 ${metres(group.distance)}`)),
            h('span',{className:'nearby-line'},multi ? `${options.length} 條路線 · ${open ? '收起' : '揀站或路線'}` : options[0].line)),
          multi && open && h('div',{className:'nearby-routes'},
            h('p',null,'呢個站有多條線。可以先揀落車站，由程式配線。'),
            h('button',{type:'button','data-nearby-auto':group.name,onClick:()=>choose(group.rows[0], true)},'先揀落車站'),
            options.map(row => h('button',{key:row.id,type:'button','data-nearby-route':row.id,
            onClick:() => choose(row)},h('strong',null,row.line),h('small',null,row.company)))));
      }));
  };
};
