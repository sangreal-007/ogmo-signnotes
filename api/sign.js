import { blocked } from "./_guard.js";
// Signs a spoken line for the Deaf participant: Sign-Speak sign language generation (avatar MP4).
// The job is async, so poll until the video is ready and return its short-lived URL.
const API = "https://api.sign-speak.com/v1/sign/generations";
export async function POST(request) {
  const no = blocked(request); if (no) return no;
  const { text } = await request.json();
  if (!text || typeof text !== "string") return Response.json({ error: "text required" }, { status: 400 });
  const headers = { Authorization: `Bearer ${process.env.SIGN_SPEAK_API_KEY}`, "Content-Type": "application/json" };
  const res = await fetch(API, { method: "POST", headers, body: JSON.stringify({ model: "slg.3.md", input: { text: text.slice(0, 500) }, avatar: "default-female" }) });
  let job = await res.json().catch(() => ({}));
  if (!res.ok) return Response.json({ error: job.error?.message || "sign generation failed" }, { status: res.status });
  const deadline = Date.now() + 40_000;
  while (!["completed", "failed", "canceled"].includes(job.status) && Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 1000));
    const poll = await fetch(`${API}/${job.id}`, { headers });
    if (poll.ok) job = await poll.json();
  }
  if (job.status !== "completed" || !job.output?.url) return Response.json({ error: job.error?.message || "sign generation timed out" }, { status: 504 });
  return Response.json({ url: job.output.url, duration: job.output.duration_sec });
}
