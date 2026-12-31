"""Record the app doing real conversions. Expects the server on localhost:3001."""
import json
import pathlib
import time

from playwright.sync_api import sync_playwright

OUT = pathlib.Path('demo-output')
OUT.mkdir(exist_ok=True)
results = {}

CAPTION = """text => {
  let el = document.getElementById('demo-caption')
  if (!el) {
    el = document.body.appendChild(document.createElement('div'))
    el.id = 'demo-caption'
    el.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99;background:#0f172a;color:#fff;padding:12px;text-align:center;font:600 18px system-ui'
  }
  el.textContent = text
}"""


def step(page, name, caption, action):
    page.evaluate(CAPTION, caption)
    started = time.time()
    try:
        value = action()
        results[name] = {'ok': True, 'result': value}
    except Exception as e:
        alerts = page.locator('[role=alert], p.text-red-600').all_inner_texts()
        results[name] = {'ok': False, 'error': str(e).splitlines()[0], 'shown': alerts}
    results[name]['seconds'] = round(time.time() - started, 1)
    page.wait_for_timeout(3000)
    page.screenshot(path=OUT / f'{name}.png')


with sync_playwright() as p:
    # Installed Chrome, because it can play H.264
    browser = p.chromium.launch(channel='chrome', args=['--autoplay-policy=no-user-gesture-required'])
    context = browser.new_context(viewport={'width': 1280, 'height': 800},
                                  record_video_dir=str(OUT), record_video_size={'width': 1280, 'height': 800})
    page = context.new_page()
    recording_started = time.time()
    page.goto('http://localhost:3001')
    page.wait_for_timeout(2000)

    def sign_to_text():
        page.locator('input[type=file]').set_input_files('demo/asl-sample.mp4')
        page.locator('video').evaluate('v => { v.muted = true; return v.play() }')
        page.wait_for_timeout(8000)
        page.get_by_role('button', name='Translate to English').click()
        results['waiting_from'] = {'ok': True, 'result': round(time.time() - recording_started, 1)}
        box = page.get_by_label('English translation')
        page.wait_for_function(
            "() => document.querySelector('textarea').value || document.querySelector('[role=alert]')",
            timeout=240_000)
        results['waiting_to'] = {'ok': True, 'result': round(time.time() - recording_started, 1)}
        assert box.input_value(), 'No translation returned'
        box.scroll_into_view_if_needed()
        return box.input_value()

    step(page, '1-sign-to-english', 'Real ASL (CDC, public domain) sent to Sign-Speak. The result is unedited.', sign_to_text)

    def deliver():
        page.get_by_role('button', name='Confirm message').click()
        page.get_by_role('tab', name='Text').evaluate("el => el.scrollIntoView({ block: 'start' })")
        page.wait_for_timeout(6000)
        for tab in ('Morse', 'Braille', 'Language'):
            page.get_by_role('tab', name=tab).click()
            page.wait_for_timeout(2500)
        page.get_by_role('button', name='Translate', exact=True).click()
        note = page.get_by_text('Machine translation by')
        note.wait_for(timeout=60_000)
        return {'yoruba': page.locator('p[lang=yo]').inner_text(), 'by': note.inner_text()}

    step(page, '2-delivery', 'The confirmed message as Morse, Braille and Yoruba', deliver)

    def reply():
        page.get_by_role('button', name='Voice or text to sign').click()
        page.get_by_label('Your reply').fill('Help is on the way. Please stay calm.')
        page.get_by_role('button', name='Show in sign language').click()
        video = page.locator('video[aria-label^="ASL"]')
        video.wait_for(timeout=180_000)
        video.evaluate("v => { v.loop = true; v.scrollIntoView({ block: 'center' }) }")
        page.wait_for_function(
            "() => document.querySelector('video[aria-label^=\"ASL\"]').currentTime > 0", timeout=30_000)
        page.wait_for_timeout(6000)
        return 'avatar video played'

    step(page, '3-reply-in-sign', 'A typed reply signed back by a Sign-Speak avatar', reply)

    path = page.video.path()
    context.close()
    browser.close()
    pathlib.Path(path).rename(OUT / 'demo.webm')

(OUT / 'results.json').write_text(json.dumps(results, indent=2, ensure_ascii=False))
print(json.dumps(results, indent=2, ensure_ascii=False))
raise SystemExit(0 if all(r['ok'] for r in results.values()) else 1)
