#!/usr/bin/env python3
"""Patch only e2/e8 map selection boundary in the CURRENT compiled host.

No checkout/reset, no root HTML changes, and no replacement of the whole
bundle from an older copy. Every replacement is checked before writing; a
concurrently changed bundle aborts. Re-running is idempotent.
"""
from pathlib import Path
import argparse

parser = argparse.ArgumentParser()
parser.add_argument('--root', type=Path, default=Path(__file__).resolve().parents[1])
args = parser.parse_args()
path = args.root / '_next/static/chunks/app/page-26001aa893165ba5-lite-map-v1.js'
source = path.read_text()
replacements = [
    ('"?v=route-map-assets-20261208-g2&"', '"?v=map-selection-20261209-v1&"'),
    ('||e.ids.length>100)return null;for(let t of e.ids)',
     '||e.ids.length>100||!e.ids.includes(e.id))return null;for(let t of e.ids)'),
    ('t.some(n=>{let t=e1.get(n);return!!t&&t.company===e.company&&t.line===e.line})',
     '(()=>{let t=e1.get(e.id);return!!t&&t.company===e.company&&t.line===e.line})()'),
    ('let i=e3(e.data.selection);i&&o(i)',
     'let i=e3(e.data.selection);if(!i){let n=c.current?.querySelector("[data-map-selection-rejected]");if(!n&&c.current){n=document.createElement("p"),n.setAttribute("data-map-selection-rejected","on"),n.setAttribute("role","alert"),n.style.cssText="margin:8px 16px;color:#9c241f",c.current.querySelector("iframe")?.before(n)}n&&(n.textContent="未能確認這個車站或路線。請重新揀正確公司／路線，再按確認；原有車站未有更改。"),u.current?.contentWindow?.postMessage({type:"jtr-map-rejected"},window.location.origin);return}c.current?.querySelector("[data-map-selection-rejected]")?.remove(),o(i)'),
    ('(null==(n=i.destination)?void 0:n.name)===r&&x.set("destinationIds",JSON.stringify(i.destination.ids));',
     '(null==(n=i.destination)?void 0:n.name)===r&&(x.set("destinationIds",JSON.stringify(i.destination.ids)),x.set("destinationId",i.destination.id),i.destination.company&&x.set("destinationCompany",i.destination.company),i.destination.line&&x.set("destinationLine",i.destination.line));'),
]
updated = source
for before, after in replacements:
    if after in updated:
        continue
    if updated.count(before) != 1:
        raise SystemExit(f'Expected exactly one boundary anchor; found {updated.count(before)}: {before[:80]}')
    updated = updated.replace(before, after, 1)
if updated == source:
    print('Map selection boundary patch already applied')
else:
    if path.read_text() != source:
        raise SystemExit('Bundle changed concurrently; retry against the current file')
    path.write_text(updated)
    print('Patched only map e2/e8 validation, rejection feedback and exact destination context')
