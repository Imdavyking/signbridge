# SignBridge

**Sign once. Be understood your reader's way.**

SignBridge is a two-way bridge. It turns a short American Sign Language (ASL) video into checked English, and turns a spoken or typed reply into an ASL avatar video.

**Live app:** https://signbridge-54fa.onrender.com/ (on a free host, so the first load can be slow)

**Demo video:** [signbridge-demo.mp4](../../blob/demo-results/signbridge-demo.mp4)

![SignBridge showing a sample message](docs/screenshot.png)

## Features
- Reply by voice or typing, shown as ASL video, large text, Morse or Braille
- Live translation from the camera in a floating panel, then one tap to send
- Spoken English as soon as a translation arrives (can be turned off)
- Record with the camera or upload a clip
- Review and correct the English before anything is shared
- Large text for screen readers and Braille displays
- Morse as sound, light and vibration
- Visual Braille preview
- Translation to Yoruba, Hausa, Igbo, French, Spanish and Arabic
- Read messages aloud to a hearing person
- Conversation history that stays on the device
- One-tap quick phrases, with sign videos cached after first use
- Emergency message with optional location, by WhatsApp or SMS
- Type or paste Braille or Morse as a reply
- Morse speed and repeat controls
- Installable on the home screen
- Send by WhatsApp, email, X or the device share menu

## How it works

    Browser (React) -> Express server -> Sign-Speak (ASL to English, English to ASL)
                                      -> OpenRouter or MyMemory (translation)

API keys stay on the server.

## Run locally
Requires Node 20.12 or newer.

    npm install
    cp .env.example .env   # add your keys
    npm run dev            # http://localhost:5173

## Tests

    npm test

## Install as an app
SignBridge is a PWA. Open the live app, then:

- **Android (Chrome):** menu (⋮), then Install app or Add to Home screen.
- **iPhone (Safari):** Share, then Add to Home Screen.
- **Computer (Chrome or Edge):** the install icon in the address bar.

Translation and online voices need an internet connection.

## Configuration
| Variable | Purpose |
| --- | --- |
| `SIGNSPEAK_API_KEY` | Video translation |
| `OPENROUTER_API_KEY` | Text translation (optional, falls back to MyMemory) |
| `OPENROUTER_MODEL` | Defaults to `google/gemini-3.1-flash-lite` |
| `SIGN_MODEL` | Recognition model, default `iris.5.gaze` |
| `DAILY_SIGN_LIMIT` | Daily cap on video translations |
| `DAILY_REPLY_LIMIT` | Daily cap on sign videos |
| `YARNGPT_API_KEY` | Online Read aloud voices for English, Yoruba, Hausa and Igbo |
| `DAILY_SPEECH_LIMIT` | Daily cap on new voice clips |
| `PORT` | Server port, default 3001 |

## API
| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Which services are configured |
| POST | `/api/sign` | Upload a video (raw body) |
| POST | `/api/live` | Short-lived pass for one live session |
| GET | `/api/sign/:id` | Translation status |
| POST | `/api/reply` | `{ "text": "..." }`, creates a sign video |
| GET | `/api/reply/:id` | Video status and URL |
| POST | `/api/translate` | `{ "text": "...", "lang": "yo" }` |

## Deploy
On Render, Railway, Fly or any Node host:

- Build: `npm install && npm run build`
- Start: `npm start`

Rate limits are held in memory, so run one instance. Set spending caps on both API keys.

## Privacy and limits
- Video is sent to Sign-Speak; text to the translation provider. The server does not store either. Voice input uses the browser's speech service.
- ASL and English only for signing.
- Automated translation can be wrong. Do not rely on it for emergencies, medical or legal decisions.

## Telegram bot
In a private chat or a group, send a signing video (under 20 MB) to get English, or send text to get an ASL avatar video.

1. Create a bot with [@BotFather](https://t.me/BotFather) and copy its token.
2. Set `TELEGRAM_BOT_TOKEN` on your host and redeploy. Outside Render, also set `PUBLIC_URL`.

**Groups:** in @BotFather, use `/setprivacy` and choose Disable, then add the bot to the group. It then sees all group messages, and sends videos and text it translates to Sign-Speak, so tell members first.

Videos pass through Telegram and are sent to Sign-Speak. The server does not store them.

## License
[MIT](LICENSE)
