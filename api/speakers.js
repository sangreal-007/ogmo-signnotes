import { blocked } from "./_guard.js";
// Tells voices apart after the meeting (Deepgram diarization; free credit, no card).
// Returns each word's time and speaker number so the app can label lines Speaker 1, 2, ...
export async function POST(request) {
  const no = blocked(request); if (no) return no;
  if (!process.env.DEEPGRAM_API_KEY) return Response.json({ error: "DEEPGRAM_API_KEY is not set" }, { status: 501 });
  const audio = await request.blob();
  if (!audio.size) return Response.json({ error: "No audio" }, { status: 400 });
  if (audio.size > 4_300_000) return Response.json({ error: "Recording too long" }, { status: 413 });
  const res = await fetch("https://api.deepgram.com/v1/listen?model=nova-3&language=multi&diarize=true", {
    method: "POST",
    headers: { Authorization: `Token ${process.env.DEEPGRAM_API_KEY}`, "Content-Type": audio.type || "audio/webm" },
    body: audio,
  });
  const data = await res.json();
  if (!res.ok) return Response.json({ error: data.err_msg ?? data }, { status: res.status });
  const words = data.results?.channels?.[0]?.alternatives?.[0]?.words ?? [];
  return Response.json({ words: words.map((w) => ({ start: w.start, end: w.end, speaker: w.speaker })) });
}
