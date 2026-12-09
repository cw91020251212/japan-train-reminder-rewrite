#!/usr/bin/env python3
"""Offer the transfer planner before diagnostic detail from the separate direct-leg matcher."""
import sys
from pathlib import Path
p = Path(sys.argv[1]) if len(sys.argv) > 1 else next((Path(__file__).resolve().parents[1] / '_next/static/chunks/app').glob('page-*-lite-map-v1.js'))
s=p.read_text()
if 'jtr-direct-detail' in s: print('Transfer-choice patch already applied');sys.exit(0)
reason='J&&(0,l.jsx)("p",{className:"journey-reason","data-journey-reason":q.reason,children:J})'
failure='q.failure&&(0,l.jsx)(eQ,{failure:q.failure})'
cta='b&&X&&(0,l.jsx)("button",{className:"action primary journey-transfer","data-journey-transfer":"on",type:"button",onClick:b,children:"查看轉車路線"})'
old=','.join((reason,failure,cta))
new=','.join(('!q.failure&&'+reason,cta,'q.failure&&(b&&X?(0,l.jsxs)("details",{className:"jtr-direct-detail",children:[(0,l.jsx)("summary",{children:"查看直達路線檢查詳情"}),(0,l.jsx)(eQ,{failure:q.failure})]}):(0,l.jsx)(eQ,{failure:q.failure}))'))
assert s.count(old)==1,'Expected unique direct-leg diagnostic and transfer action'
p.write_text(s.replace(old,new,1));print('Applied transfer choice patch')
