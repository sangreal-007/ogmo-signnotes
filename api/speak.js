import { blocked } from "./_guard.js";
// Voices a signed line out loud for hearing participants (Sign-Speak text-to-speech, MP3).
export async function POST(request) {
  const no = blocked(request); if (no) return no;
  const { text, voice } = await request.json();
  if (!text || typeof text !== "string") return Response.json({ error: "text required" }, { status: 400 });
  const res = await fetch("https://api.sign-speak.com/v1/audio/speech", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.SIGN_SPEAK_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ model: "tts.1", input: text.slice(0, 4096), voice: voice === "male" ? "default-male" : "default-female" }),
  });
  if (!res.ok) return Response.json({ error: await res.text() }, { status: res.status });
  return new Response(res.body, { headers: { "Content-Type": res.headers.get("Content-Type") ?? "audio/mpeg" } });
}
