import { sessionFrom, getEvents, getRegs, saveRegs, EVENT_CATS } from "../lib/admin.mjs";

// POST /api/event-reg  body: { id: eventId, cat: "5K"|"10K"|"HM"|"FM"|null }  (pelari login Strava; null = batal)
export default async (req) => {
  if (req.method !== "POST") return new Response("bad", { status: 405 });
  const me = sessionFrom(req);
  if (!me) return Response.json({ error: "Sambungkan Strava dulu untuk mendaftar." }, { status: 401 });
  let b;
  try { b = await req.json(); } catch { return Response.json({ error: "Data tidak valid." }, { status: 400 }); }
  const ev = (await getEvents()).find((x) => x.id === String(b.id));
  if (!ev) return Response.json({ error: "Event tidak ditemukan." }, { status: 404 });
  const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  if (ev.e < today) return Response.json({ error: "Event ini sudah lewat." }, { status: 400 });
  const regs = await getRegs();
  const m = (regs[ev.id] ||= {});
  if (b.cat === null || b.cat === "") delete m[String(me.id)];
  else if (EVENT_CATS.includes(b.cat)) m[String(me.id)] = b.cat;
  else return Response.json({ error: "Pilih kategori 5K, 10K, HM, atau FM." }, { status: 400 });
  await saveRegs(regs);
  return Response.json({ ok: true, cat: m[String(me.id)] || null }, { headers: { "Cache-Control": "no-store" } });
};
export const config = { path: "/api/event-reg" };
