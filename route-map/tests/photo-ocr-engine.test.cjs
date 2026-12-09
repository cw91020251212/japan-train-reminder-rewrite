const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const script = fs.readFileSync(require('node:path').join(__dirname, '../photo-ocr-engine.js'), 'utf8');
function environment(fetchImpl) {
  let closed = 0;
  class Canvas {
    constructor(w, h) { this.width = w; this.height = h; }
    getContext() { return { fillRect() {}, drawImage() {}, getImageData: () => ({ data: new Uint8ClampedArray([180,180,180,255,230,230,230,255]) }), putImageData(p) { Canvas.lastPixels = [...p.data]; } }; }
  }
  const env = { location: { href: 'http://localhost:4199/index.html', origin: 'http://localhost:4199' }, URL, AbortController, DOMException, setTimeout, clearTimeout, fetch: fetchImpl, OffscreenCanvas: Canvas, createImageBitmap: async () => ({ width: 12000, height: 9000, close() { closed++; } }) };
  vm.runInNewContext(script, env);
  return { api: env.RailPhotoOCR, env, Canvas, closed: () => closed };
}
test('aspect-preserving bounds for huge, small, tall and invalid dimensions', () => {
  const { api } = environment();
  for (const [w,h] of [[12000,9000],[300,100],[4000,200],[1,50000],[1,1]]) {
    const out = api.dimensions(w,h);
    assert.ok(out.width <= 2000 && out.height <= 2000 && out.width*out.height <= 4000000);
    assert.ok(out.width <= w*2 && out.height <= h*2);
  }
  assert.equal(api.dimensions(12000,9000).width,2000);
  assert.equal(api.dimensions(300,100).width,600);
  assert.throws(() => api.dimensions(NaN, 1));
});
test('same-origin GET retries a transient 503 once', async () => {
  let calls = 0;
  const { api } = environment(async () => ++calls === 1 ? { ok:false,status:503 } : {ok:true,arrayBuffer:async()=>new ArrayBuffer(4)});
  assert.equal((await api.fetchLocalBuffer('/ocr-v5/model.onnx')).byteLength,4);
  assert.equal(calls,2);
});
test('404 and cross-origin URLs do not retry; abort is preserved', async () => {
  let calls = 0;
  const { api } = environment(async () => {calls++; return {ok:false,status:404};});
  await assert.rejects(api.fetchLocalBuffer('/missing'),/404/);
  assert.equal(calls,1);
  await assert.rejects(api.fetchLocalBuffer('https://elsewhere.invalid/model'));
  assert.equal(calls,1);
  const controller = new AbortController(); controller.abort();
  await assert.rejects(api.fetchLocalBuffer('/model',{signal:controller.signal}),{name:'AbortError'});
});
const result = (text, confidence) => ({text,confidence,lines:[[{text,confidence,box:{x:2,y:3,width:30,height:10}}]]});
test('strong first result is returned without enhancement, decode closed and canvas released', async () => {
  const { api, closed } = environment();
  const first = result('東京',.97);
  let calls=0, image;
  const got = await api.recognizePP({recognize:async c=>{calls++;image=c;return first;}},{});
  assert.equal(got,first); assert.equal(calls,1); assert.equal(closed(),1); assert.equal(image.width,1);
});
test('weak pass improved by contrast selects one intact result, does not concatenate text', async () => {
  const { api } = environment();
  const results = [result('?',.2),result('品川',.96)];
  let calls=0;
  const got = await api.recognizePP({recognize:async()=>results[calls++]},{});
  assert.equal(got,results[1]);assert.equal(calls,2);assert.equal(got.text,'品川');assert.equal(got.lines[0][0].box.x,2);
});
test('optional pass failure retains original output', async () => {
  const { api } = environment(); let calls=0; const first=result('?',.2);
  assert.equal(await api.recognizePP({recognize:async()=>{if(calls++)throw Error('optional');return first;}},{}),first);
});
test('late worker initialization is disposed after UI timeout', async () => {
  const { api } = environment();let disposed=0;
  await assert.rejects(api.bounded(new Promise(resolve=>setTimeout(()=>resolve({}),25)),5,()=>{disposed++;}));
  await new Promise(resolve=>setTimeout(resolve,35));assert.equal(disposed,1);
});
