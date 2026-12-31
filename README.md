# Ogmo SignNotes

ASL and voice meeting notes, built for the Sign-Speak IRIS 5 Hackathon (December 2026).

Live: https://ogmo-signnotes.vercel.app — no account needed. No camera or signing? Press **Try a Sample Meeting** on the home screen.

## What it does

- Signing → live captions (Sign-Speak IRIS 5 sign language recognition over WebRTC) → spoken aloud (Sign-Speak TTS).
- Sample meeting: a Sign-Speak avatar (sign language generation) plays the Deaf signer, so it runs with no camera.
- Speech → live captions (Sign-Speak ASR), with the original language shown for Spanish, French and German speakers.
- Hands-free mode with Sign Activity Detection; manual Sign button as fallback.
- QR code guest view: others follow the captions on their phones.
- After the meeting: notes, decisions, action items, transcript with named speakers, AI edits, export.

## How it is built

Static `index.html` + `app.js` + `style.css`, no build step. Serverless routes on Vercel:

| Route | Job |
|---|---|
| `api/session.js` | Mints a one-session Sign-Speak realtime client secret (sign recognition + speech recognition). API keys never reach the browser. |
| `api/sign.js` | Sign-Speak sign language generation: makes avatar signing videos; `scripts/sample-clips.mjs` used it to make the sample signer clips in `avatar/`. |
| `api/speak.js` | Sign-Speak text-to-speech for signed lines. |
| `api/transcribe.js` | Original-language text for spoken lines (Deepgram nova-3, Groq Whisper fallback). |
| `api/languages.js` | Names the language of each original-language line. |
| `api/speakers.js` | Tells voices apart after the meeting (Deepgram diarization, optional). |
| `api/notes.js` | Turns the transcript into Markdown notes and revises them on request (Groq). |
| `api/relay.js` | Posts live lines to the guest view. |
| `api/_guard.js` | Shared request checks. |

## Run locally

```bash
npm install
cp .env.example .env   # add SIGN_SPEAK_API_KEY and GROQ_API_KEY; DEEPGRAM_API_KEY optional
npm run dev            # http://localhost:3000
```

`/?debug` exposes `window.signnotes` to feed fake API events without a camera.
