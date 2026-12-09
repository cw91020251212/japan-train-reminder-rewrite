"""Compare real-browser evidence without treating manual direction choice as automatic OCR.
python3 tools/ticket-ocr-fixtures/compare.py BASELINE_DIR CANDIDATE_DIR OUTPUT.md
"""
import json,sys
from pathlib import Path

def pair(value):
    if value is None:return 'not captured'
    return ' → '.join(v or 'not matched' for v in value)

def main():
    baseline,candidate,out=map(Path,sys.argv[1:4])
    old=json.loads((baseline/'results.json').read_text());new=json.loads((candidate/'results.json').read_text())
    indexed={r['case']:r for r in old['results']}
    rows=new['results'];positive={'normal','normal-labeled','normal-fields','low-contrast','rotated','small'}
    selected=[r for r in rows if r['case'] in positive]
    before_ok=sum(indexed.get(r['case'],{}).get('checks',{}).get('endpoint_pair_correct',False) for r in selected)
    completed=sum(r.get('checks',{}).get('endpoint_pair_correct',False) for r in selected)
    assisted=sum(r.get('checks',{}).get('endpoint_pair_correct',False) and r.get('completion_mode')=='manual-direction-assisted' for r in selected)
    explicit=sum(r.get('checks',{}).get('endpoint_pair_correct',False) and r.get('completion_mode')=='explicit-confirmation' for r in selected)
    failed=[r['case'] for r in rows if not r.get('passed')]
    lines=[f'# Ticket OCR browser QA comparison', '',f'Across the {len(selected)} positive synthetic image cases, baseline returned the correct endpoint pair in {before_ok} cases. Candidate completed the correct pair in {completed} cases after the tested UI actions. Of those completions, {assisted} required an explicit direction choice; {explicit} used the review confirmation button. These are separate outcomes, not an OCR accuracy percentage.', '',f'Candidate checks failed for: {", ".join(failed) if failed else "none of the executed cases"}.', '', '## Frozen baseline and tested candidate', '',f'Baseline: `{old["base"]}`. Frozen from exact Git blobs at HEAD `1ced06c864376ac8b941da008b522bfbc2b2a51f`, excluding tools/docs. Snapshot is under `/tmp/jtr-ocr/qa/baseline/japan-train-reminder-rewrite`; blob manifest is `/tmp/jtr-ocr/qa/baseline/snapshot.json`.', '',f'Candidate: `{new["base"]}`. Each case records the SHA-256 of loaded app/worker/parser/review scripts where observed. Results are in `{candidate}`. This comparison uses the definitive English-watermark fixtures; earlier probe results remain separately preserved.', '', '## What the browser exercised', '', 'The harness uses genuine photo/camera file-chooser controls and real image bytes. It does not inject recognized text, mock OCR, call a private recognizer directly, or change application state. ONNX models, dictionary and ORT/WASM assets load from the tested origin. Per-case JSON stores request URLs, methods, HTTP statuses, browser errors, stage timestamps, raw OCR text and UI endpoint fields.', '', 'Fixtures are deterministic synthetic QA images, not real or public-license tickets. They contain no private data or real ticket numbers. The builder renders exact Japanese text with Chromium and creates bounded contrast/rotation/size variants. The camera case exercises the actual capture file-input route using a fixture; headless Chromium does not test physical camera focusing, camera permissions, iOS Safari, HEIC support or the user’s actual failed photograph.', '', 'The original manual map fallback is opened through its real button on negative and partial cases. Amount-only and admission checks assert that no concrete ready-GPS route or applied auto-route is shown. No GPS reminder is started by this harness. The negative amount-only fixture deliberately includes a different issuing station. The admission fixture includes an issuing station and a non-ride notice.', '', '## Case evidence', '']
    for r in rows:
        name=r['case'];b=indexed.get(name)
        lines.extend([f'### {name}', '',f'Expected pair: **{pair(r.get("expected_pair"))}**.'])
        if r.get('user_direction_override'):lines.append(f'OCR image ground truth is {pair(r.get("ocr_ground_truth_pair"))}; this case explicitly selects the reverse direction as a user correction, not an OCR extraction success.')
        if b:lines.append(f'Baseline pair: **{pair(b.get("observed_pair"))}**. Time: {b.get("elapsed_seconds")} s. Failure stage: {b.get("failure_stage") or "none recorded"}.')
        lines.append(f'Candidate pair: **{pair(r.get("observed_pair"))}**. OCR-settle time: {r.get("ocr_elapsed_seconds")} s. Total OCR/UI completion time: {r.get("elapsed_seconds")} s. Completion mode: `{r.get("completion_mode", "not captured")}`. Failure stage: {r.get("failure_stage") or "none recorded"}.')
        lines.append(f'Checks: {json.dumps(r.get("checks",{}),ensure_ascii=False)}.')
        if r.get('direction_choices'):lines.append(f'Direction buttons observed: {"; ".join(r["direction_choices"])}.')
        if r.get('exception'):lines.append(f'Exception: `{r["exception"]}`.')
        if b:lines.extend(['','Baseline raw OCR:','```text',b.get('raw_text') or '(No raw OCR result was produced.)','```'])
        raw=r.get('raw_text') or r.get('before_confirmation',{}).get('raw_text')
        lines.extend(['','Candidate raw OCR:','```text',raw or '(No raw OCR result was produced.)','```',''])
        lines.append(f'JSON: `{candidate/name}.json`. Screenshot: `{candidate/name}.png`; review screenshot, when present: `{candidate/name}-review.png`.')
        if r.get('cancelled'):lines.append(f'Cancel state: {r["cancelled"].get("status")}. Retry used the same file through the actual photo control.')
        lines.append('')
    lines.extend(['## Repeat the run', '', '```bash', 'python3 tools/ticket-ocr-fixtures/build.py', 'BASE=http://127.0.0.1:4201/japan-train-reminder-rewrite/ OUT=/tmp/jtr-ocr/qa/repeat-baseline CASES=normal,normal-labeled,low-contrast,rotated,small,no-match,unreadable,amount-only,admission,cancel-retry,invalid-file,corrupt-image TIMEOUT=60 python3 tools/ticket-ocr.browser.py', 'BASE=http://127.0.0.1:4199/japan-train-reminder-rewrite/ OUT=/tmp/jtr-ocr/qa/repeat-candidate CASES=normal,normal-labeled,low-contrast,rotated,small,no-match,unreadable,amount-only,admission,cancel-retry,invalid-file,corrupt-image,direction-reverse,camera-normal TIMEOUT=60 python3 tools/ticket-ocr.browser.py', '```', '', 'Set BASE to a supplied public same-origin URL to repeat there. Use a new OUT directory for every build. TIMEOUT bounds each OCR attempt; failures exit nonzero. WIDTH defaults to 390 CSS pixels and can be set to 320. A fixture hash and loaded-script hashes identify the actual comparison.', '', '## Problems caught during integration', '', 'Early candidate probes exposed direction buttons rendering `[object Object] → [object Object]`; the parser returned endpoint objects while that host version expected strings. Evidence remains in `/tmp/jtr-ocr/qa/candidate-direction-probe`. A separate harness polling race, where the old status node disappeared as review mounted, was fixed by one atomic DOM read; that early timeout is not counted as an application failure.', '', 'The original fixture watermark included a Japanese “not an actual ticket” sentence. That introduced a ticket-type keyword into admission images, so the watermark was changed to English-only and the definitive baseline was rerun. Old fixture bytes and probe evidence remain in `/tmp/jtr-ocr/qa/first-fixtures` and the first-run folders.', '', 'External follow-up for repeated endpoint, decode and object-string errors is recorded in `/tmp/jtr-ocr/qa/external-followup.md`. Those sources explain component behavior; they are not evidence of this app’s end-to-end recognition accuracy.', ''])
    out.parent.mkdir(parents=True,exist_ok=True);out.write_text('\n'.join(lines),encoding='utf-8');print(out)
if __name__=='__main__':main()
