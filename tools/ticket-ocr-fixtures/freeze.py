"""Freeze a published app working tree for stable black-box QA, not deployment.
python3 tools/ticket-ocr-fixtures/freeze.py SOURCE_DIR SNAPSHOT_PARENT BASELINE_APP_DIR
Snapshot app is SNAPSHOT_PARENT/japan-train-reminder-rewrite. Requires new destination.
Identical assets hardlink only to the immutable baseline snapshot, NEVER live source.
Checks source hashes before/after the operation and refuses a racing snapshot.
"""
from pathlib import Path
import hashlib,json,os,sys,time

SKIP={'tools','docs','.git','__pycache__'}
def scan(root):
    rows={}
    for p in sorted(root.rglob('*')):
        rel=p.relative_to(root)
        if not p.is_file() or any(part in SKIP for part in rel.parts) or p.suffix in ('.py','.pyc'):continue
        data=p.read_bytes();rows[str(rel)]={'sha256':hashlib.sha256(data).hexdigest(),'size':len(data)}
    return rows

def main():
    source,parent,baseline=map(lambda s:Path(s).resolve(),sys.argv[1:4]);dest=parent/'japan-train-reminder-rewrite'
    if dest.exists():raise SystemExit('Refusing existing snapshot app; select a new SNAPSHOT_PARENT')
    before=scan(source);dest.mkdir(parents=True);shared=0;copied=0
    for rel,info in before.items():
        p=source/rel;b=p.read_bytes()
        if hashlib.sha256(b).hexdigest()!=info['sha256']:raise RuntimeError('Source changed during freeze: '+rel)
        out=dest/rel;out.parent.mkdir(parents=True,exist_ok=True);old=baseline/rel
        if old.is_file() and old.stat().st_size==len(b) and hashlib.sha256(old.read_bytes()).hexdigest()==info['sha256']:
            os.link(old,out);shared+=len(b)
        else:out.write_bytes(b);copied+=len(b)
    after=scan(source)
    if before!=after:raise RuntimeError('Source changed during freeze; snapshot must NOT be tested')
    manifest={'source':str(source),'captured_unix':time.time(),'source_unchanged_during_freeze':True,'files':before,'shared_immutable_baseline_bytes':shared,'copied_bytes':copied,'app_root':str(dest)}
    (parent/'snapshot.json').write_text(json.dumps(manifest,indent=2)+'\n')
    print(json.dumps({k:v for k,v in manifest.items() if k!='files'},indent=2))
if __name__=='__main__':main()
