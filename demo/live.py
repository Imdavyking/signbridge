"""Live translation test: the sample clip plays as the camera. Writes demo-output/live.json."""
import json
import pathlib
import time

from playwright.sync_api import sync_playwright

OUT = pathlib.Path('demo-output')
OUT.mkdir(exist_ok=True)
result = {'ok': False, 'partials': []}

with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome', args=[
        '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream',
        '--use-file-for-fake-video-capture=/tmp/camera.y4m'])
    page = browser.new_context(viewport={'width': 1280, 'height': 900}, permissions=['camera']).new_page()
    try:
        page.goto('http://localhost:3001')
        page.get_by_role('button', name='Live', exact=True).click()
        page.get_by_role('button', name='Start live translation').click()
        page.get_by_role('button', name='Finish').wait_for(timeout=120_000)
        started = time.time()
        box = page.get_by_label('English translation')
        while time.time() - started < 28:
            page.wait_for_timeout(1000)
            text = box.input_value()
            if text and (not result['partials'] or result['partials'][-1]['text'] != text):
                result['partials'].append({'at': round(time.time() - started, 1), 'text': text})
        page.get_by_role('button', name='Finish').click()
        page.get_by_role('button', name='Start live translation').wait_for(timeout=90_000)
        result['final'] = box.input_value()
        alerts = page.locator('[role=alert]').all_inner_texts()
        result['ok'] = bool(result['final']) and not alerts
        result['shown'] = alerts
    except Exception as e:
        result['error'] = str(e).splitlines()[0]
        result['shown'] = page.locator('[role=alert], [role=status]').all_inner_texts()
    page.screenshot(path=OUT / '4-live.png')
    browser.close()

(OUT / 'live.json').write_text(json.dumps(result, indent=2, ensure_ascii=False))
print(json.dumps(result, indent=2, ensure_ascii=False))
raise SystemExit(0 if result['ok'] else 1)
