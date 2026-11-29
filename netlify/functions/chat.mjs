import { getStore } from "@netlify/blobs";
import { sessionFrom } from "../lib/admin.mjs";

const MAX = 60;
export default async (req) => {
  const s = getStore("liga-lari");
  let msgs = (await s.get("chat", { type: "json" })) || [];
  if (req.method === "POST") {
    const me = sessionFrom(req); // nama diambil dari sesi Strava, bukan dari input pengguna
    if (!me) return Response.json({ error: "Sambungkan Strava dulu untuk ikut ngobrol." }, { status: 401 });
    let b;
    try { b = await req.json(); } catch { return new Response("bad", { status: 400 }); }
    const m = String(b.text || "").trim().slice(0, 240);
    if (!m) return new Response("kosong", { status: 400 });
    msgs.push({ t: Date.now(), n: String(me.name).slice(0, 30), m });
    msgs = msgs.slice(-MAX);
    await s.setJSON("chat", msgs);
  }
  return Response.json(msgs, { headers: { "Cache-Control": "no-store" } });
};
export const config = { path: "/api/chat" };
