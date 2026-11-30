import { getStore } from "@netlify/blobs";
import { isAdmin, getPlans, savePlans, RUN_TYPES, normPace, normKm } from "../lib/admin.mjs";

// POST /api/plan (admin) body: { id, week: "YYYY-MM-DD" (hari Senin), days: [7 x {t,km,pace,note} | null] }
export default async (req) => {
  if (req.method !== "POST") return new Response("bad", { status: 405 });
  if (!isAdmin(req)) return Response.json({ error: "Khusus admin. Masuk ulang." }, { status: 401 });
  let b;
  try { b = await req.json(); } catch { return Response.json({ error: "Data tidak valid." }, { status: 400 }); }
  const id = String(b.id || ""), week = String(b.week || "");
  if (!/^\d+$/.test(id)) return Response.json({ error: "ID pelari tidak valid." }, { status: 400 });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(week) || new Date(week + "T00:00:00Z").getUTCDay() !== 1)
    return Response.json({ error: "Minggu harus diawali hari Senin." }, { status: 400 });
  if (!Array.isArray(b.days) || b.days.length !== 7) return Response.json({ error: "Menu harus 7 hari." }, { status: 400 });
  const ath = await getStore("liga-lari").get(`athlete:${id}`, { type: "json" });
  if (!ath) return Response.json({ error: "Pelari tidak ditemukan." }, { status: 404 });

  const days = b.days.map((d) => {
    if (!d || !RUN_TYPES.includes(d.t)) return null;
    const km = normKm(d.km);
    return {
      t: d.t,
      km: km > 0 && km <= 100 ? km : 0,
      pace: normPace(d.pace),
      note: String(d.note || "").trim().slice(0, 120),
      ...(d.t === "raceevent" ? { ev: String(d.ev || "").trim().slice(0, 60) } : {}),
    };
  });

  const all = await getPlans();
  const mine = (all[id] ||= {});
  if (days.every((d) => !d)) delete mine[week]; else mine[week] = days;
  // simpan paling banyak 30 minggu terbaru per pelari
  for (const k of Object.keys(mine).sort().slice(0, -30)) delete mine[k];
  await savePlans(all);
  return Response.json({ ok: true, days: mine[week] || null }, { headers: { "Cache-Control": "no-store" } });
};
export const config = { path: "/api/plan" };
