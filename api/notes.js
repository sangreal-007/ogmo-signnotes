import { blocked } from "./_guard.js";
// Turns the meeting transcript (ASL + voice) into Markdown notes with Groq (free tier, no card).
// Each Groq model has its own free-tier quota, so when one is rate-limited or the transcript is too big, try the next.
const MODELS = ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "openai/gpt-oss-20b"];
const MAX_CHARS = [400_000, 30_000, 16_000]; // smaller models get the end of a long transcript

const SYSTEM = `You write meeting notes for a mixed Deaf and hearing meeting.
The transcript mixes lines recognized from American Sign Language (marked ASL) and lines transcribed from speech (marked Voice).
Recognition can be imperfect: if a line looks garbled, keep its likely meaning and mark it "(unclear)" rather than inventing details.
A line ending in [CHECK] is a signed line whose "not", number or date may be misread: never state it as a firm decision or action item; under Open questions add "Confirm with <name>: <the point>". Never copy the [CHECK] tag.
Treat ASL and voice participants equally. Attribute points to the person who made them.
Output Markdown only, with these sections:
# <short meeting title>
## Summary (3-5 bullets)
## Decisions
## Action items (- [ ] owner: task)
## Open questions
Write "None" under an empty section. Keep it short and plain.
Never add "(ASL)", "(Voice)" or similar tags; just use people's names.`;

const REVISE = `You edit meeting notes written in Markdown. Apply the user's requested change and keep everything else.
Keep the same section structure (# title, ## Summary, ## Decisions, ## Action items with "- [ ] owner: task", ## Open questions) unless the user asks otherwise.
Use the transcript only to check facts. Never add "(ASL)" or "(Voice)" tags. Output the full revised Markdown only.`;

const ASK = `You answer questions during a live meeting, using its transcript so far (lines from American Sign Language and from speech).
Answer in plain text and keep it short: 1-3 sentences, or up to 4 bullets that start with "• ". No Markdown headings, no bold.
For "what did I miss", recap the most recent part of the meeting. If the transcript does not say, say so.
Recognition can be imperfect. Never add "(ASL)" or "(Voice)" tags; use people's names.`;

export async function POST(request) {
  const no = blocked(request); if (no) return no;
  const { lines, title, notes, instruction, question } = await request.json();
  if (!Array.isArray(lines) || lines.length === 0 || lines.length > 3000 || JSON.stringify(lines).length > 400_000) {
    return Response.json({ error: "No transcript yet" }, { status: 400 });
  }
  if (!process.env.GROQ_API_KEY) {
    return Response.json({ error: "GROQ_API_KEY is not set on the server" }, { status: 500 });
  }
  const full = lines.map((l) => `[${l.time}] ${l.who} (${l.mode}): ${l.text}${l.check ? " [CHECK]" : ""}`).join("\n");
  const messages = (transcript) => question
    ? [
        { role: "system", content: ASK },
        { role: "user", content: `<transcript>\n${transcript}\n</transcript>\nQuestion: ${String(question).slice(0, 500)}` },
      ]
    : instruction && notes
    ? [
        { role: "system", content: REVISE },
        { role: "user", content: `<transcript>\n${transcript}\n</transcript>\n<notes>\n${String(notes).slice(0, 20000)}\n</notes>\nChange: ${String(instruction).slice(0, 500)}` },
      ]
    : [
        { role: "system", content: SYSTEM },
        { role: "user", content: `${title ? `Meeting title: ${String(title).slice(0, 120)}\n` : ""}<transcript>\n${transcript}\n</transcript>` },
      ];

  let res, data;
  for (let i = 0; i < MODELS.length; i++) {
    res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: MODELS[i], messages: messages(full.slice(-MAX_CHARS[i])) }),
    });
    data = await res.json().catch(() => ({}));
    if (res.ok || ![413, 429, 498, 500, 502, 503].includes(res.status)) break;
  }
  if (!res.ok) {
    const busy = [413, 429, 498, 500, 502, 503].includes(res.status);
    return Response.json({ error: busy ? "The notes service is busy. Try again in a minute." : data.error?.message ?? "Notes failed" }, { status: res.status });
  }

  const markdown = data.choices?.[0]?.message?.content?.trim();
  if (question) return Response.json({ answer: markdown || "No answer." });
  if (!markdown) return Response.json({ error: "Notes could not be generated for this transcript." }, { status: 422 });
  return Response.json({ markdown });
}
