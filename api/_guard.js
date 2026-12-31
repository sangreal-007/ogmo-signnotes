// Only this site's own pages may call the API, so other websites can't spend the API keys' credit.
// Browsers always send Sec-Fetch-Site / Origin; scripts can fake them, so the real cap is the
// Vercel Firewall rate limit on /api/*.
export function blocked(request) {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return Response.json({ error: "Forbidden" }, { status: 403 });
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== (request.headers.get("x-forwarded-host") || request.headers.get("host") || new URL(request.url).host)) return Response.json({ error: "Forbidden" }, { status: 403 });
  return null;
}
