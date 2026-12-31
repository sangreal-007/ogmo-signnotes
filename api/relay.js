import { blocked } from "./_guard.js";
// Forwards live lines to the guest view's ntfy.sh room. ntfy refuses posts sent from browsers, so they go through here.
export async function POST(request) {
  const no = blocked(request); if (no) return no;
  const { room, msg } = await request.json();
  if (!/^signnotes-[a-z0-9]{20}$/.test(room || "")) return Response.json({ error: "bad room" }, { status: 400 });
  const body = JSON.stringify(msg);
  if (body.length > 4000) return Response.json({ error: "too long" }, { status: 413 });
  const res = await fetch(`https://ntfy.sh/${room}`, { method: "POST", body });
  return Response.json({ ok: res.ok }, { status: res.ok ? 200 : 502 });
}
