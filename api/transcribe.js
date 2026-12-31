import { blocked } from "./_guard.js";
// Transcribes speech in its original language so non-English speech can be shown above Sign-Speak's English.
// Deepgram nova-3 (language limited to English, Spanish, Russian, French, German) when DEEPGRAM_API_KEY is set;
// otherwise Groq Whisper (free tier allows only 100 requests a day). Returns timed segments and the language.
const NAMES = { en: "English", es: "Spanish", ru: "Russian", fr: "French", de: "German" };

export async function POST(request) {
  const no = blocked(request); if (no) return no;
  const audio = await request.blob();
  if (!audio.size) return Response.json({ error: "No audio" }, { status: 400 });
  if (audio.size > 4_300_000) return Response.json({ error: "Recording too long for original-language pass" }, { status: 413 });
  const wav = (request.headers.get("content-type") || "").includes("wav");

  if (process.env.DEEPGRAM_API_KEY) {
    // One line: English or one of the supported languages (Spanish, Russian, French, German), never open-ended detection.
    // A line is either English or the language picked in Settings: a two-way choice is far more reliable on short clips.
    const other = NAMES[request.headers.get("x-lang")] ? request.headers.get("x-lang") : null;
    const langs = !wav ? "language=multi" : other && other !== "en" ? `detect_language=en&detect_language=${other}`
      : "detect_language=en&detect_language=es&detect_language=ru&detect_language=fr&detect_language=de";
    const res = await fetch(`https://api.deepgram.com/v1/listen?model=nova-3&smart_format=true&utterances=true&${langs}`, {
      method: "POST",
      headers: { Authorization: `Token ${process.env.DEEPGRAM_API_KEY}`, "Content-Type": wav ? "audio/wav" : "audio/webm" },
      body: audio,
    });
    const data = await res.json();
    if (!res.ok) return Response.json({ error: data.err_msg ?? data }, { status: res.status });
    const ch = data.results?.channels?.[0] ?? {};
    const code = (ch.detected_language || "en").slice(0, 2);
    const utts = data.results?.utterances ?? [];
    const segments = utts.length ? utts.map((u) => ({ start: u.start, end: u.end, text: u.transcript.trim() }))
      : [{ start: 0, end: 0, text: (ch.alternatives?.[0]?.transcript || "").trim() }];
    return Response.json(wav ? { language: code, name: NAMES[code] || code, confidence: ch.language_confidence ?? 0, segments } : { language: null, segments });
  }

  if (!process.env.GROQ_API_KEY) return Response.json({ error: "No transcription key is set on the server" }, { status: 500 });
  const form = new FormData();
  form.append("file", new File([audio], wav ? "line.wav" : "meeting.webm", { type: wav ? "audio/wav" : "audio/webm" }));
  form.append("model", "whisper-large-v3");
  const prompt = decodeURIComponent(request.headers.get("x-prompt") || "").slice(0, 400);
  if (prompt) form.append("prompt", prompt); // earlier lines keep Whisper on the same language
  form.append("response_format", "verbose_json");
  const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
    body: form,
  });
  const data = await res.json();
  if (!res.ok) return Response.json({ error: data.error?.message ?? data }, { status: res.status });
  return Response.json({
    language: data.language,
    segments: (data.segments ?? []).map((s) => ({ start: s.start, end: s.end, text: s.text.trim() })),
  });
}
