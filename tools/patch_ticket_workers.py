#!/usr/bin/env python3
"""Rebuild original local OCR worker adapters; keep upstream engine, decoder and assets."""
from pathlib import Path
import subprocess

repo = Path(__file__).resolve().parents[1]
for filename, alias in [('939.c9a841142fc53931.js', 'K'), ('637.3c3b5df7d425f486.js', '$')]:
    rel = '_next/static/chunks/' + filename
    original = subprocess.check_output(['git', '-C', str(repo), 'show', '1ced06c:' + rel], text=True)
    current = (repo / rel).read_text()
    s = original
    old = 'let n=await fetch(e[t]);if(!n.ok)throw Error("辨識模型未能載入，請檢查網絡後再試。相片沒有上傳。");r.push(await n.arrayBuffer())'
    new = 'r.push(await RailPhotoOCR.fetchLocalBuffer(e[t]))'
    assert s.count(old) == 1
    s = s.replace(old, new)
    old = 'processing:{engine:"canvas-native"},recognition:'
    assert s.count(old) == 1
    s = s.replace(old, 'processing:{engine:"canvas-native"},detection:{maxSideLength:1920},recognition:')
    start = s.index('let a=await createImageBitmap(new Blob([t]))')
    end = s.index('let c=await n.recognize(o);', start) + len('let c=await n.recognize(o);')
    s = s[:start] + 'let c=await RailPhotoOCR.recognizePP(n,new Blob([t]));' + s[end:]
    old = 'try{' + ('C' if alias == 'K' else 'F') + '("載入本機辨識模型。'
    assert s.count(old) == 1
    s = s.replace(old, 'try{importScripts((0,' + alias + '.l)("/route-map/photo-ocr-engine.js?v=20261209-ocr1"));' + ('C' if alias == 'K' else 'F') + '("載入本機辨識模型。')
    # Idempotent and refuse unrelated edits rather than overwriting a collaborator.
    assert current in (original, s), 'Worker changed independently: ' + rel
    (repo / rel).write_text(s)
    print('Patched', rel)
