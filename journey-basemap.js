/* JTR journey basemap: deliberately no labels, POIs, rail or transit rendering. */
(function (global) {
  'use strict';
  var script = document.currentScript;
  var assetBase = new URL('journey-basemap/', script && script.src || document.baseURI).href;
  var tileJSON = 'https://tiles.openfreemap.org/planet';
  var attribution = '<a href="https://openfreemap.org/">OpenFreeMap</a> &middot; &copy; <a href="https://openmaptiles.org/">OpenMapTiles</a> &middot; &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
  var decoderPromise;
  // Positive allowlist, NOT a generic transportation style. Platforms, tramways,
  // rail, transit, ferries, aerialways and all unknown classes are excluded.
  var roadWidths = {motorway:2.5,trunk:2.3,primary:1.9,secondary:1.5,tertiary:1.2,minor:0.8,service:0.6};
  var excludedSubclass = /rail|tram|subway|monorail|funicular|platform|transit|bus|ferry|aerial/i;
  function decoder() {
    if (global.JTRVectorTileDecode) return Promise.resolve();
    if (!decoderPromise) decoderPromise = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      var timer = setTimeout(function () { reject(new Error('Local vector decoder timed out')); }, 10000);
      s.src = assetBase + 'vector-decoder.js';
      s.onload = function () { clearTimeout(timer); global.JTRVectorTileDecode ? resolve() : reject(new Error('Vector decoder unavailable')); };
      s.onerror = function () { clearTimeout(timer); reject(new Error('Local vector decoder could not load')); };
      document.head.appendChild(s);
    });
    return decoderPromise;
  }
  function get(url, signal) {
    return fetch(url, {mode:'cors',credentials:'omit',signal:signal}).then(function (r) {
      if (!r.ok) throw new Error('Geographic source HTTP ' + r.status);
      return r;
    });
  }
  function neutral(ctx, size) {
    ctx.fillStyle = '#f2f3ef'; ctx.fillRect(0,0,size,size);
    ctx.strokeStyle = '#e4e7e2'; ctx.lineWidth = 0.5;
    ctx.beginPath();
    for (var p=0;p<=size;p+=64) {ctx.moveTo(p,0);ctx.lineTo(p,size);ctx.moveTo(0,p);ctx.lineTo(size,p);}
    ctx.stroke();
  }
  function path(ctx, feature, size, extent) {
    var geom = feature.loadGeometry(), scale = size / extent;
    ctx.beginPath();
    geom.forEach(function (ring) {
      ring.forEach(function (p,i) {if(i) ctx.lineTo(p.x*scale,p.y*scale); else ctx.moveTo(p.x*scale,p.y*scale);});
      if (feature.type === 3) ctx.closePath();
    });
  }
  function paint(ctx, tile, size, z) {
    ctx.fillStyle = '#f2f3ef'; ctx.fillRect(0,0,size,size);
    if (!tile || !tile.layers || !Object.keys(tile.layers).length) throw new Error('Geographic tile contains no vector layers');
    var drawn=0;
    // Only these geometry layers are ever traversed; names and station POIs are ignored.
    ['landcover','landuse','park','water','waterway','transportation'].forEach(function (name) {
      var layer = tile.layers[name]; if (!layer) return;
      for (var i=0;i<layer.length;i++) {
        var f=layer.feature(i), p=f.properties, c=p.class;
        if (name === 'transportation') {
          if (!Object.prototype.hasOwnProperty.call(roadWidths,c) || excludedSubclass.test(p.subclass || '') || f.type !== 2 || p.indoor) continue;
          if ((c==='minor'||c==='service') && z<12) continue;
          path(ctx,f,size,layer.extent);
          ctx.lineCap='round';ctx.lineJoin='round';
          ctx.strokeStyle = c==='motorway'||c==='trunk' ? '#c7bdab' : '#d0cec3';
          ctx.lineWidth = roadWidths[c];ctx.stroke();
          if (z>=12 && roadWidths[c]>1) {ctx.strokeStyle='#faf9f4';ctx.lineWidth=Math.max(0.5,roadWidths[c]-0.8);ctx.stroke();}
        } else if (name === 'waterway') {
          if (f.type!==2 || p.brunnel==='tunnel') continue;
          path(ctx,f,size,layer.extent);ctx.strokeStyle='#bcd3da';ctx.lineWidth=c==='river'?1.5:0.8;ctx.stroke();
        } else {
          if(f.type!==3) continue;
          if(name==='landcover' && !/^(wood|grass|wetland)$/.test(c)) continue;
          if(name==='landuse' && !/^(forest|grass|recreation_ground|village_green)$/.test(c)) continue;
          path(ctx,f,size,layer.extent);
          ctx.fillStyle=name==='water'?'#b4d3dd':'#d9e5cf';ctx.fill('evenodd');
        }
        drawn++;
      }
    });
    return drawn;
  }
  // The neutral/background colour alone is never proof of geographic paint.
  // Read backing pixels (not CSS), also on HiDPI canvases. Sampling is bounded.
  function hasPaint(tile, clip) {
    var ctx=tile.getContext('2d'), w=tile.width, h=tile.height;
    var pixels=ctx.getImageData(0,0,w,h).data;
    var x0=clip?Math.max(0,Math.floor(clip.x0)):0,y0=clip?Math.max(0,Math.floor(clip.y0)):0;
    var x1=clip?Math.min(w,Math.ceil(clip.x1)):w,y1=clip?Math.min(h,Math.ceil(clip.y1)):h;
    for(var y=y0;y<y1;y+=4) for(var x=x0;x<x1;x+=4) {
      var i=(y*w+x)*4;
      if(pixels[i+3] && (pixels[i]!==242 || pixels[i+1]!==243 || pixels[i+2]!==239)) return true;
    }
    return false;
  }
  global.JTRJourneyBasemap = {
    add: function (map, opts) {
      opts=opts||{};
      if (!global.L || !map) throw new Error('Leaflet map is required');
      var source=null, removed=false, ready=false, lastError=0, active=0, queue=[];
      var initController=new AbortController();
      var initTimer=setTimeout(function(){initController.abort();},10000);
      var Layer=L.GridLayer.extend({
        // GridLayer.redraw() calls _clampZoom(map.getZoom()) without the rounding
        // used by _setView(). Our source becomes available asynchronously and
        // redraws at the UI's fractional camera zoom. Round before projection
        // and tile wrapping, never just the URL; keep camera scaling unchanged.
        _clampZoom:function(z) {
          return L.GridLayer.prototype._clampZoom.call(this,Math.round(z));
        },
        createTile:function(coords,done) {
          var tile=document.createElement('canvas'), size=this.getTileSize().x;
          var ratio=Math.min(global.devicePixelRatio||1,2);
          tile.width=tile.height=size*ratio;tile.style.width=tile.style.height=size+'px';
          tile.style.opacity='1';
          var ctx=tile.getContext('2d');ctx.scale(ratio,ratio);neutral(ctx,size);
          tile.setAttribute('aria-hidden','true');
          if(!source) {setTimeout(function(){done(null,tile);},0);return tile;}
          tile._jtrAbort=new AbortController();
          var task=function() {
            if (removed || tile._jtrAbort.signal.aborted) return Promise.resolve();
            var timer=setTimeout(function(){tile._jtrAbort.abort();},10000);
            var u=source.tiles[0].replace('{z}',coords.z).replace('{x}',coords.x).replace('{y}',coords.y);
            return get(u,tile._jtrAbort.signal).then(function(r){return r.arrayBuffer();}).then(function(bytes) {
              if(removed || tile._jtrAbort.signal.aborted) return;
              var data=global.JTRVectorTileDecode(bytes), drawn=paint(ctx,data,size,coords.z);
              if(!drawn || !hasPaint(tile)) throw new Error('Geographic tile has no visible geographic paint');
              tile.dataset.features=String(drawn);tile.dataset.geography='painted';done(null,tile);
              layer.status='online';
              global.requestAnimationFrame(checkReady);
            }).catch(function(e) {
              if(removed || tile._jtrUnloaded) return;
              neutral(ctx,size);tile.dataset.geography='unavailable';
              done(null,tile);warn(e,'TILE_UNAVAILABLE');
            }).finally(function(){clearTimeout(timer);});
          };
          queue.push(task);pump();return tile;
        },
        onRemove:function(m) {
          removed=true;clearTimeout(initTimer);initController.abort();queue=[];
          Object.keys(this._tiles||{}).forEach(function(k){var t=layer._tiles[k].el;if(t._jtrAbort)t._jtrAbort.abort();});
          L.GridLayer.prototype.onRemove.call(this,m);
        }
      });
      var layer=new Layer({tileSize:256,maxNativeZoom:14,maxZoom:20,minZoom:0,attribution:attribution,pane:'tilePane',zIndex:0,updateWhenIdle:true,keepBuffer:1});
      layer.status='loading';
      function pump() {
        while(active<4 && queue.length && !removed) {
          active++;
          Promise.resolve().then(queue.shift()).finally(function(){active--;pump();});
        }
      }
      function checkReady() {
        if(ready || removed) return;
        var m=map.getContainer().getBoundingClientRect();
        if(!m.width || !m.height) return;
        var visible=Object.keys(layer._tiles||{}).some(function(k){
          var t=layer._tiles[k].el;
          if(t.dataset.geography!=='painted' || !t.isConnected) return false;
          var r=t.getBoundingClientRect(),x0=Math.max(m.left,r.left,0),y0=Math.max(m.top,r.top,0);
          var x1=Math.min(m.right,r.right,global.innerWidth),y1=Math.min(m.bottom,r.bottom,global.innerHeight);
          if(x1<=x0 || y1<=y0 || !r.width || !r.height) return false;
          return hasPaint(t,{x0:(x0-r.left)*t.width/r.width,y0:(y0-r.top)*t.height/r.height,x1:(x1-r.left)*t.width/r.width,y1:(y1-r.top)*t.height/r.height});
        });
        if(!visible) return;
        ready=true;
        var info={mode:'online',scope:'worldwide; Japan nationwide',source:'OpenFreeMap / OpenMapTiles / OpenStreetMap',layer:layer};
        if(opts.onReady)opts.onReady(info);layer.fire('basemapready',info);
      }
      function warn(e,code) {
        layer.status='fallback';
        // Error callbacks are notices, not fatal: real tiles already loaded remain visible.
        // AbortError can be a DOMException with a read-only numeric .code.
        e=new Error(e&&e.message||'Geographic source unavailable',{cause:e});
        e.code=code;e.mode='fallback';e.scope='neutral grid only where geographic tiles are unavailable';
        e.notice='Geographic background unavailable in some areas; the neutral grid is not a real map. Journey overlays remain available.';
        if(Date.now()-lastError>15000){lastError=Date.now();if(opts.onError)opts.onError(e);layer.fire('basemaperror',{error:e});}
      }
      layer.on('tileunload',function(e){e.tile._jtrUnloaded=true;if(e.tile._jtrAbort)e.tile._jtrAbort.abort();});
      layer.on('tileload',function(){global.requestAnimationFrame(checkReady);});
      map.on('moveend resize',checkReady);
      layer.on('remove',function(){map.off('moveend resize',checkReady);});
      layer.addTo(map);
      Promise.all([decoder(),get(tileJSON,initController.signal).then(function(r){return r.json();})]).then(function(results) {
        clearTimeout(initTimer);if(removed)return;
        var j=results[1];
        if(!j.tiles || !j.tiles.length || !/^https:\/\/tiles\.openfreemap\.org\//.test(j.tiles[0])) throw new Error('Unexpected geographic tile source');
        source=j;layer.redraw();
      }).catch(function(e){clearTimeout(initTimer);if(!removed)warn(e,'SOURCE_UNAVAILABLE');});
      return layer;
    }
  };
})(window);
