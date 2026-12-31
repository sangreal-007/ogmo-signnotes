import { blocked } from "./_guard.js";
// Mints a one-session Sign-Speak client secret. The secret key never leaves the server.
const URL = "https://api.sign-speak.com/v1/realtime/client_secrets";

// autotrigger: true = hands-free (SLR starts on detected signing); false = Tap to sign (detection only drives the indicator).
function body(withActivityDetection, autotrigger) {
  const slr = { model: "iris.5.glance", interim: { model: "iris.5.glimpse" } };
  if (withActivityDetection) slr.sign_activity_detection = { enabled: true, autotrigger };
  return JSON.stringify({ session: { modalities: ["slr", "asr"], slr, asr: { model: "asr.1" } } });
}

async function mint(withActivityDetection, autotrigger = false) {
  const headers = {
    Authorization: `Bearer ${process.env.SIGN_SPEAK_API_KEY}`,
    "Content-Type": "application/json",
  };
  if (withActivityDetection) headers["Sign-Speak-Beta"] = "sign-activity-detection";
  return fetch(URL, { method: "POST", headers, body: body(withActivityDetection, autotrigger) });
}

export async function POST(request) {
  const no = blocked(request); if (no) return no;
  if (!process.env.SIGN_SPEAK_API_KEY) {
    return Response.json({ error: "SIGN_SPEAK_API_KEY is not set on the server" }, { status: 500 });
  }
  // Signing detection drives "is signing" and Auto mode in the browser (start/stop sent from there),
  // so Auto vs Tap can be switched mid-meeting. No access to the preview: Tap only.
  let activity = true;
  let res = await mint(true, false);
  if (res.status === 403 || res.status === 400) {
    activity = false;
    res = await mint(false, false);
  }
  const data = await res.json();
  if (!res.ok) return Response.json({ error: data }, { status: res.status });
  return Response.json({
    client_secret: data.client_secret.value,
    ice_servers: data.ice_servers ?? [],
    activity,
  });
}
