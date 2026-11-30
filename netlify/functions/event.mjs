import { isAdmin, getEvents, saveEvents, getRegs, saveRegs, EVENT_TYPES } from "../lib/admin.mjs";

// POST /api/event (admin)  body: { act:"save", id?, n, s, e?, type } | { act:"delete", id }
export default async (req) => {
  if (req.method !== "POST") return new Response("bad", { status: 405 });
  if (!isAdmin(req)) return Response.json({ error: "Khusus admin. Masuk ulang." }, { status: 401 });
  let b;
  try { b = await req.json(); } catch { return Response.json({ error: "Data tidak valid." }, { status: 400 }); }
  const list = await getEvents();
  const bad = (m) => Response.json({ error: m }, { status: 400 });
  if (b.act === "delete") {
    const out = list.filter((x) => x.id !== String(b.id));
    await saveEvents(out);
    const regs = await getRegs(); delete regs[String(b.id)]; await saveRegs(regs);
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  }
  const n = String(b.n || "").trim().slice(0, 60), s = String(b.s || ""), e = String(b.e || "") || s, type = String(b.type || "");
  if (!n) return bad("Nama race event wajib diisi.");
  const okD = (x) => /^\d{4}-\d{2}-\d{2}$/.test(x) && !isNaN(Date.parse(x));
  if (!okD(s) || !okD(e)) return bad("Tanggal tidak valid.");
  if (e < s) return bad("Tanggal selesai tidak boleh sebelum tanggal mulai.");
  if (!EVENT_TYPES.includes(type)) return bad("Pilih jenis race.");
  let id = String(b.id || "");
  const i = list.findIndex((x) => x.id === id);
  const item = { id: id || "e" + Date.now().toString(36), n, s, e, type };
  if (i >= 0) list[i] = item; else list.push(item);
  await saveEvents(list.slice(0, 60));
  return Response.json({ ok: true, event: item }, { headers: { "Cache-Control": "no-store" } });
};
export const config = { path: "/api/event" };
