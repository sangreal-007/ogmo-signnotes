<div align="center">

<img src="logo.png" width="88" alt="Ogmo logo">

# Ogmo SignNotes

**Sign and talk in one conversation.**

ASL and speech, side by side, in one live meeting, on one laptop.<br>
Signing becomes captions and a voice. Speech becomes captions. Everyone leaves with the same notes.

[![Try it live](https://img.shields.io/badge/Try_it_live-ogmo--signnotes.vercel.app-2e2a7a?style=for-the-badge)](https://ogmo-signnotes.vercel.app)
[![Built with Sign-Speak IRIS 5](https://img.shields.io/badge/Built_with-Sign--Speak_IRIS_5-6c69b4?style=for-the-badge)](https://sign-speak.com)
[![No account needed](https://img.shields.io/badge/No_account-needed-ffe5a8?style=for-the-badge&labelColor=f2ede3)](https://ogmo-signnotes.vercel.app)

<img src="docs/live.jpg" width="820" alt="A live meeting: a signing avatar on camera, Spanish speech shown above its English caption">

</div>

---

## Hi, I'm Daria 👋

I'm an alumna of the **Apple Academy** and the **Apple Entrepreneurship Institute**, a huge tech enthusiast and an accessibility advocate.

I'm building **Ogmo**: live captions and notes for Deaf and hard of hearing students in academies and universities. So much of class happens out loud (the lecture, the questions, the side comments), and I want accessible notes to be as natural a part of the room as the whiteboard.

It's all inspired by my cousin. We grew up together, and I saw first-hand how much gets lost when everyone in the room just talks.

Ogmo already turned speech into captions and notes. What was missing was the other direction: **the Deaf student's own voice, in ASL.** That's why Sign-Speak caught my attention. I joined the IRIS 5 Hackathon two days before the deadline, and SignNotes is what I built in those two days. 💜

---

## What it does

<table>
<tr>
<td width="50%" valign="top">

**🤟 Signing → captions → voice**<br>
IRIS 5 reads ASL from the camera live, and Sign-Speak's voice reads each signed line out loud for the room.

**🗣️ Speech → captions**<br>
Hearing people's words show up as big, color-coded captions, one color per speaker.

**🌎 Their own language**<br>
Someone speaks Spanish? The original sits right above the English, so nobody's words get flattened.

</td>
<td width="50%" valign="top">

**📱 Guests on their phones**<br>
Scan a QR code and follow the captions live. No install, no account.

**📝 Same notes for everyone**<br>
When the meeting ends: summary, decisions, action items and a transcript with every speaker named. Nobody has to ask "what did I miss?"

**▶️ Try it without signing**<br>
*Try a Sample Meeting* plays a team sync where a Sign-Speak avatar signs, through the same live pipeline.

</td>
</tr>
</table>

<div align="center">
<img src="docs/home.jpg" width="49%" alt="Home screen with stats, action items and meetings">
<img src="docs/notes.jpg" width="49%" alt="After the meeting: notes on the left, transcript with speaker labels on the right">
</div>

---

## Sign-Speak inside

| | |
|---|---|
| **Realtime API** | One WebRTC session carries both sides: `slr` (IRIS 5 `iris.5.glance`, with `iris.5.glimpse` interim text) and `asr` (`asr.1`). |
| **Sign Activity Detection** | Hands-free signing and the "Signing" indicator, with a manual Sign button as fallback. |
| **Text-to-speech** | `tts.1` voices every signed line; `asr.mute` stops the laptop from captioning its own voice. |
| **Sign generation** | `slg.3.md` made the avatar who plays Sam in the sample meeting. |

The API key never reaches the browser: a server route mints a one-session client secret.

---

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

---

<div align="center">
Made with 💜 by Daria for the <b>Sign-Speak IRIS 5 Hackathon</b>, December 2026.<br>
<sub>Next stop: bringing this back into Ogmo for lectures, study groups and office hours.</sub>
</div>
