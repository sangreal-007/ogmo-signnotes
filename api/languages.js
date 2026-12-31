import { blocked } from "./_guard.js";
// Names the language of each original-language line (e.g. "Spanish"), so the transcript can say what it was translated from.
export async function POST(request) {
  const no = blocked(request); if (no) return no;
  const { texts, hint, english } = await request.json();
  if (!Array.isArray(texts) || !texts.length) return Response.json({ languages: [] });
  if (!process.env.GROQ_API_KEY) return Response.json({ error: "GROQ_API_KEY is not set on the server" }, { status: 500 });
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "openai/gpt-oss-120b",
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: 'For each numbered text, name its main language in English (e.g. "Spanish", "Russian", "English"). Read the spelling carefully: ñ, ¿, ¡, "usted", "qué", "hola", "pero", "muy" mean Spanish; ã, õ, ç, "não", "você", "obrigado" mean Portuguese. Reply as JSON: {"languages": ["...", ...]} in the same order.' },
        { role: "user", content: texts.slice(0, 200).map((t, i) => `${i + 1}. ${String(t).slice(0, 300)}`).join("\n") + (hint ? `\n(Speech recognizer guessed: ${String(hint).slice(0, 30)}; it can be wrong.)` : "") },
      ],
    }),
  });
  const data = await res.json();
  if (!res.ok) return Response.json({ error: data.error?.message ?? data }, { status: res.status });
  try {
    return Response.json({ languages: JSON.parse(data.choices[0].message.content).languages ?? [] });
  } catch {
    return Response.json({ languages: [] });
  }
}
