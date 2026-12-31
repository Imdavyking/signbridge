# SignBridge

**Sign once. Be understood your reader's way.**

SignBridge turns a short American Sign Language (ASL) video into English that the signer checks, then delivers it in the format the reader needs.

![SignBridge showing a sample message](docs/screenshot.png)

## Features
- Record with the camera or upload a clip
- Review and correct the English before anything is shared
- Large text for screen readers and Braille displays
- Morse as sound, light and vibration
- Visual Braille preview
- Translation to Yoruba, Hausa, Igbo, French, Spanish and Arabic
- Send by WhatsApp, email, X or the device share menu

## How it works

    Browser (React) -> Express server -> Sign-Speak (ASL to English)
                                      -> OpenRouter or MyMemory (translation)

API keys stay on the server.

## Run locally
Requires Node 20.12 or newer.

    npm install
    cp .env.example .env   # add your keys
    npm run dev            # http://localhost:5173

## Configuration
| Variable | Purpose |
| --- | --- |
| `SIGNSPEAK_API_KEY` | Video translation |
| `OPENROUTER_API_KEY` | Text translation (optional, falls back to MyMemory) |
| `OPENROUTER_MODEL` | Defaults to `google/gemini-3.1-flash-lite` |
| `DAILY_SIGN_LIMIT` | Daily cap on video translations |
| `PORT` | Server port, default 3001 |

## API
| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Which services are configured |
| POST | `/api/sign` | Upload a video (raw body) |
| GET | `/api/sign/:id` | Translation status |
| POST | `/api/translate` | `{ "text": "...", "lang": "yo" }` |

## Deploy
On Render, Railway, Fly or any Node host:

- Build: `npm install && npm run build`
- Start: `npm start`

Rate limits are held in memory, so run one instance. Set spending caps on both API keys.

## Privacy and limits
- Video is sent to Sign-Speak; text to the translation provider. The server does not store either.
- ASL to English only.
- Automated translation can be wrong. Do not rely on it for emergencies, medical or legal decisions.

## License
[MIT](LICENSE)
