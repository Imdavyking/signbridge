"""Record a narrated demo of the app doing real conversions. Expects the server on localhost:3001."""
import json
import os
import pathlib
import subprocess
import time

from playwright.sync_api import sync_playwright

OUT = pathlib.Path('demo-output')
SPEED = 8
VOICE = os.environ.get('VOICE', 'en-US-AndrewNeural')

NARRATION = {
    'intro': 'This is SignBridge. It connects people who sign with people who do not. '
             'Someone signs once, and the message arrives in the form the reader needs.',
    'capture': 'This is real American Sign Language, from a public video by the Centers for Disease Control, '
               'signed by Amy Peterson, a Certified Deaf Interpreter.',
    'translating': 'We send the clip to Sign Speak, which turns the signing into English. This wait is sped up.',
    'review': 'Here is the English, exactly as it came back. The signer can correct it before anyone else sees it.',
    'text': 'Once confirmed, it appears as large text, ready for screen readers and Braille displays.',
    'morse': 'It can also be played as Morse code, using sound, light, and vibration on supported phones.',
    'braille': 'This is a visual preview of the message in Braille.',
    'language': 'And it can be translated into another language. Here it is in Yoruba, by machine translation.',
    'reply': 'It works in reverse too. A hearing person types or speaks a reply.',
    'avatar': 'A Sign Speak avatar signs it back in American Sign Language.',
    'live': 'There is also live translation. The signer signs to the camera, and a rough draft appears while they are still signing.',
    'sent': 'When they finish, the final English is spoken aloud, and one tap sends it into the conversation.',
    'emergency': 'In an emergency, one button prepares a help message with your location, to send by WhatsApp or text.',
    'outro': 'SignBridge. Automated translation can be wrong, so always check anything important. Thanks for watching.',
}

CAPTION = """text => {
  let el = document.getElementById('demo-caption')
  if (!el) {
    el = document.body.appendChild(document.createElement('div'))
    el.id = 'demo-caption'
    el.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99;background:#0f172a;color:#fff;padding:12px;text-align:center;font:600 18px system-ui'
  }
  el.textContent = text
}"""


def run(*args):
    return subprocess.run(args, check=True, capture_output=True, text=True).stdout


def speak():
    """Spoken before recording, so each scene knows how long to stay on screen."""
    clips = {}
    for scene, text in NARRATION.items():
        file = OUT / f'voice-{scene}.mp3'
        for attempt in range(4):
            try:
                run('edge-tts', '--voice', VOICE, '--rate=-5%', '--text', text, '--write-media', str(file))
                break
            except subprocess.CalledProcessError:
                if attempt == 3:
                    raise
        seconds = float(run('ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(file)))
        clips[scene] = (file, seconds)
    return clips


class Narrator:
    def __init__(self, page, clips):
        self.page, self.clips = page, clips
        self.started = time.time()
        self.until = 0
        self.voices = []  # (file, start time in the recording)
        self.waits = []   # (start, end) stretches to speed up

    def now(self):
        return time.time() - self.started

    def hold(self):
        """Stay on screen until the current sentence has finished."""
        self.page.wait_for_timeout(max(0, self.until - self.now()) * 1000 + 400)

    def say(self, scene, caption):
        self.hold()
        self.page.evaluate(CAPTION, caption)
        file, seconds = self.clips[scene]
        self.voices.append((file, self.now()))
        self.until = self.now() + seconds

    def wait(self, action):
        """Run a slow action and mark the silent part of it to be sped up."""
        self.hold()
        start = self.now()
        action()
        end = self.now()
        if end - start >= 6:
            self.waits.append((start + 1, end - 1))


def encode(source, out, waits, voices):
    """Speed up the waits, label them, and lay the narration over the picture."""
    font = run('fc-match', '-f', '%{file}', 'DejaVu Sans:bold')
    label = (f"drawtext=fontfile={font}:text='Processing time shortened ({SPEED}x speed)':"
             "x=(w-tw)/2:y=20:fontsize=24:fontcolor=white:box=1:boxcolor=black@0.8:boxborderw=12")
    parts, start = [], 0
    for a, b in waits:
        parts.append(f'trim={start:.2f}:{a:.2f},setpts=PTS-STARTPTS,fps=30')
        parts.append(f'trim={a:.2f}:{b:.2f},setpts=(PTS-STARTPTS)/{SPEED},fps=30,{label}')
        start = b
    parts.append(f'trim=start={start:.2f},setpts=PTS-STARTPTS,fps=30')
    graph = ';'.join(f'[0:v]{part}[v{i}]' for i, part in enumerate(parts))
    graph += ';' + ''.join(f'[v{i}]' for i in range(len(parts))) + f'concat=n={len(parts)}:v=1,format=yuv420p[v]'
    silent = OUT / 'silent.mp4'
    run('ffmpeg', '-y', '-v', 'error', '-i', str(source), '-filter_complex', graph, '-map', '[v]',
        '-c:v', 'libx264', '-crf', '23', str(silent))

    def output_time(t):
        return t - sum(max(0, min(t, b) - a) * (1 - 1 / SPEED) for a, b in waits)

    length = run('ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(silent)).strip()
    mix = ';'.join(f'[{i + 1}:a]aresample=48000,adelay={round(output_time(at) * 1000)}:all=1[a{i}]'
                   for i, (_, at) in enumerate(voices))
    mix += ';' + ''.join(f'[a{i}]' for i in range(len(voices)))
    mix += f'amix=inputs={len(voices)}:normalize=0,apad=whole_dur={length},atrim=end={length}[a]'
    inputs = [arg for file, _ in voices for arg in ('-i', str(file))]
    run('ffmpeg', '-y', '-v', 'error', '-i', str(silent), *inputs, '-filter_complex', mix, '-map', '0:v', '-map', '[a]',
        '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', str(out))
    silent.unlink()


def main():
    OUT.mkdir(exist_ok=True)
    results = {}
    clips = speak()

    def step(page, name, action):
        try:
            results[name] = {'ok': True, 'result': action()}
        except Exception as e:
            alerts = page.locator('[role=alert], p.text-red-600').all_inner_texts()
            results[name] = {'ok': False, 'error': str(e).splitlines()[0], 'shown': alerts}
        page.screenshot(path=OUT / f'{name}.png')

    with sync_playwright() as p:
        # Installed Chrome, because it can play H.264
        browser = p.chromium.launch(channel='chrome', args=[
            '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream',
            '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=/tmp/camera.y4m'])
        context = browser.new_context(viewport={'width': 1280, 'height': 800}, permissions=['camera'],
                                      record_video_dir=str(OUT), record_video_size={'width': 1280, 'height': 800})
        page = context.new_page()
        narrator = Narrator(page, clips)
        page.goto('http://localhost:3001')

        def sign_to_text():
            narrator.say('intro', 'SignBridge')
            narrator.hold()
            page.locator('input[type=file]').set_input_files('demo/asl-sample.mp4')
            page.locator('video').evaluate("v => { v.muted = true; v.scrollIntoView({ block: 'center' }); return v.play() }")
            narrator.say('capture', 'Real ASL: CDC public domain video')
            narrator.hold()
            narrator.say('translating', 'Translating with Sign-Speak')
            page.get_by_role('button', name='Translate to English').click()
            box = page.get_by_label('English translation')
            narrator.wait(lambda: page.wait_for_function(
                "() => document.querySelector('textarea').value || document.querySelector('[role=alert]')",
                timeout=240_000))
            assert box.input_value(), 'No translation returned'
            box.evaluate("el => el.scrollIntoView({ block: 'center' })")
            narrator.say('review', 'Unedited result. The signer reviews it.')
            return box.input_value()

        step(page, '1-sign-to-english', sign_to_text)

        def deliver():
            narrator.hold()
            page.get_by_role('button', name='Confirm message').click()
            page.get_by_role('tab', name='Text').evaluate("el => el.scrollIntoView({ block: 'start' })")
            narrator.say('text', 'Large, Braille-ready text')
            for tab, scene in (('Morse', 'morse'), ('Braille', 'braille'), ('Language', 'language')):
                narrator.hold()
                page.get_by_role('tab', name=tab).click()
                narrator.say(scene, tab)
            page.get_by_role('button', name='Translate', exact=True).click()
            note = page.get_by_text('Machine translation by')
            note.wait_for(timeout=60_000)
            def read_aloud(name):
                narrator.hold()
                button = page.get_by_role('tabpanel').get_by_role('button', name='Read aloud')
                button.evaluate("el => el.scrollIntoView({ block: 'center' })")
                with page.expect_response('**/api/speak', timeout=90_000) as info:
                    button.click()
                response = info.value
                assert response.ok, f'{name} voice failed: {response.status}'
                file = OUT / f'voice-read-{name}.mp3'
                file.write_bytes(response.body())
                seconds = float(run('ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(file)))
                page.evaluate(CAPTION, f'Read aloud: {name} (YarnGPT)')
                narrator.voices.append((file, narrator.now()))
                narrator.until = narrator.now() + seconds
                clips[f'read-{name}'] = (file, seconds)

            texts = {'yoruba': page.locator('p[lang=yo]').inner_text()}
            read_aloud('Yoruba')
            for code, name in (('ig', 'Igbo'), ('ha', 'Hausa')):
                narrator.hold()
                page.get_by_label('Target language').select_option(code)
                page.get_by_role('button', name='Translate', exact=True).click()
                page.locator(f'p[lang={code}]').wait_for(timeout=60_000)
                texts[name.lower()] = page.locator(f'p[lang={code}]').inner_text()
                read_aloud(name)
            narrator.hold()
            page.get_by_role('tab', name='Text').click()
            read_aloud('English')
            return texts

        step(page, '2-delivery', deliver)

        def reply():
            narrator.hold()
            page.get_by_role('button', name='Voice or text to sign').click()
            page.get_by_label('Your reply').fill('Help is on the way. Please stay calm.')
            narrator.say('reply', 'The reply')
            narrator.hold()
            page.get_by_role('button', name='Show in sign language').click()
            video = page.locator('video[aria-label^="ASL"]')
            narrator.wait(lambda: video.wait_for(timeout=180_000))
            video.evaluate("v => { v.loop = true; v.scrollIntoView({ block: 'center' }) }")
            narrator.say('avatar', 'Signed by a Sign-Speak avatar')
            page.wait_for_function(
                "() => document.querySelector('video[aria-label^=\"ASL\"]').currentTime > 0", timeout=30_000)
            return 'avatar video played'

        step(page, '3-reply-in-sign', reply)

        def live():
            narrator.hold()
            page.get_by_role('button', name='Sign to text').click()
            page.get_by_role('button', name='Live', exact=True).click()
            page.evaluate('window.scrollTo(0, 0)')
            narrator.say('live', 'Live translation (draft while signing)')
            page.get_by_role('button', name='Start live translation').click()
            finish = page.get_by_role('button', name='Finish')
            narrator.wait(lambda: finish.wait_for(timeout=120_000))
            page.wait_for_timeout(18_000)
            finish.click()
            send = page.get_by_role('button', name='Send', exact=True)
            narrator.wait(lambda: send.wait_for(timeout=90_000))
            narrator.say('sent', 'Final result, then Send')
            narrator.hold()
            text = page.get_by_label('English translation').input_value()
            send.click()
            return text

        step(page, '4-live', live)

        def emergency():
            narrator.hold()
            page.evaluate('window.scrollTo(0, 0)')
            page.get_by_role('button', name='Emergency').click()
            narrator.say('emergency', 'Emergency message')
            narrator.hold()
            page.get_by_role('button', name='Close').click()
            return 'shown'

        step(page, '5-emergency', emergency)
        narrator.say('outro', 'SignBridge')
        narrator.hold()

        path = page.video.path()
        context.close()
        browser.close()

    encode(path, OUT / 'signbridge-demo.mp4', narrator.waits, narrator.voices)
    pathlib.Path(path).unlink()
    for file, _ in clips.values():
        file.unlink()
    (OUT / 'results.json').write_text(json.dumps(results, indent=2, ensure_ascii=False))
    print(json.dumps(results, indent=2, ensure_ascii=False))
    raise SystemExit(0 if all(r['ok'] for r in results.values()) else 1)


if __name__ == '__main__':
    main()
