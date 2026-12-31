// Makes the sample meeting's signer clips (avatar/sam-N.mp4) with Sign-Speak sign generation.
// Run with `npm run dev` going: node scripts/sample-clips.mjs
import { readFileSync, writeFileSync } from "node:fs";
const src = readFileSync("app.js", "utf8");
const start = src.indexOf("const SAMPLE = [");
const SAMPLE = eval("(" + src.slice(start + "const SAMPLE = ".length, src.indexOf("];", start) + 1) + ")");
const asl = SAMPLE.filter((l) => l[0] === "asl").map((l) => l[2]);
await Promise.all(asl.map(async (text, i) => {
  const res = await fetch("http://localhost:3000/api/sign", { method: "POST", headers: { "Content-Type": "application/json", "Sec-Fetch-Site": "same-origin" }, body: JSON.stringify({ text }) });
  const { url } = await res.json();
  writeFileSync(`avatar/sam-${i + 1}.mp4`, Buffer.from(await (await fetch(url)).arrayBuffer()));
  console.log(`avatar/sam-${i + 1}.mp4`, text);
}));
