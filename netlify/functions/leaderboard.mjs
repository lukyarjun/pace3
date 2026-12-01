import { getMeta, listAthletes, syncAll, seasonStartTs } from "../lib/strava.mjs";
import { getPlans, getEvents, getRegs } from "../lib/admin.mjs";

const STALE_MS = 30 * 60 * 1000;
const FORCE_MS = 5 * 60 * 1000;
const DAY = 864e5;
const mondayKey = (iso) => {
  const d = new Date(iso.slice(0, 10) + "T00:00:00Z");
  return new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * DAY).toISOString().slice(0, 10);
};
const addDays = (key, n) => new Date(Date.parse(key + "T00:00:00Z") + n * DAY).toISOString().slice(0, 10);
const r1 = (n) => Math.round(n * 10) / 10;

export default async (req) => {
  const force = new URL(req.url).searchParams.has("refresh");
  let meta = await getMeta();
  const age = Date.now() - (meta.lastSync || 0);
  const need = (await listAthletes()).some((a) => a.from !== seasonStartTs()); // data lama belum ditarik dari 1 Nov
  if (need || age > STALE_MS || (force && age > FORCE_MS)) {
    try { await syncAll(); meta = await getMeta(); } catch {}
  }

  // Minggu berjalan: Senin-Minggu, zona WIB
  const nowWib = new Date(Date.now() + 7 * 3600e3);
  const thisKey = mondayKey(nowWib.toISOString());
  const lastKey = addDays(thisKey, -7);
  const startKey = mondayKey(new Date(seasonStartTs() * 1000 + 7 * 3600e3).toISOString());
  const plans = await getPlans();
  const nextKey = addDays(thisKey, 7);

  // 8 minggu terakhir (terlama -> terbaru), tidak lebih awal dari minggu pertama musim
  const wkKeys = [];
  for (let i = 7; i >= 0; i--) { const k = addDays(thisKey, -7 * i); if (k >= startKey) wkKeys.push(k); }

  const rows = (await listAthletes()).map((a) => {
    const runs = a.runs || [];
    const weeks = {}, days = {};
    let dist = 0, time = 0, best = null;
    for (const r of runs) {
      dist += r.distance; time += r.time;
      const w = (weeks[mondayKey(r.date)] ||= { n: 0, m: 0, t: 0, l: [] });
      w.n++; w.m += r.distance; w.t += r.time;
      w.l.push([r.date.slice(0, 10), Math.round(r.distance / 10) / 100, r.distance >= 100 ? Math.round(r.time / (r.distance / 1000)) : 0]);
      const dk = r.date.slice(0, 10), dd = (days[dk] ||= [0, 0, 0]);
      dd[0] += r.distance / 1000; dd[1]++; dd[2] += r.time;
      if (r.distance >= 1000) {
        const p = r.time / (r.distance / 1000);
        if (best === null || p < best) best = p;
      }
    }
    const W = Object.values(weeks);
    const t = weeks[thisKey] || { n: 0, m: 0 };
    const l = weeks[lastKey] || { n: 0, m: 0 };
    // rata-rata km dari maks. 4 minggu penuh terakhir (bantu admin menetapkan target)
    const done = wkKeys.filter((k) => k < thisKey).slice(-4);
    const avg4 = done.length ? done.reduce((s, k) => s + (weeks[k]?.m || 0), 0) / done.length / 1000 : null;
    const wp = plans[String(a.id)]?.[thisKey] || null;
    const pk = wp ? wp.reduce((s, d) => s + (d ? d.km : 0), 0) : 0; // target mingguan = jumlah target harian
    const tg = pk > 0 ? { km: r1(pk), runs: wp.filter((d) => d && d.t !== "rest" && d.km > 0).length, note: "" } : null;
    return {
      id: a.id,
      name: a.name,
      sex: a.sex === "M" || a.sex === "F" ? a.sex : null,
      km: dist / 1000,
      runs: runs.length,
      time,
      pace: dist > 0 ? time / (dist / 1000) : null,
      bestPace: best,
      longest: Math.max(0, ...runs.map((r) => r.distance)) / 1000,
      weekRuns: t.n, weekKm: t.m / 1000,
      lastRuns: l.n, lastKm: l.m / 1000,
      bestRuns: Math.max(0, ...W.map((w) => w.n)),
      bestKm: Math.max(0, ...W.map((w) => w.m)) / 1000,
      avg4: avg4 === null ? null : r1(avg4),
      weeks: wkKeys.map((k) => { const w = weeks[k]; return { k, km: r1((w?.m || 0) / 1000), n: w?.n || 0, p: w && w.m >= 100 ? Math.round(w.t / (w.m / 1000)) : 0, runs: (w?.l || []).sort((a, b) => a[0].localeCompare(b[0])) }; }),
      target: tg ? { km: tg.km, runs: tg.runs || null, note: tg.note || "" } : null,
      plans: plans[String(a.id)] || {},
      days: Object.fromEntries(Object.entries(days).map(([k, v]) => [k, [Math.round(v[0] * 100) / 100, v[1], v[0] > 0.1 ? Math.round(v[2] / v[0]) : 0]])),
      error: !!a.error,
    };
  });

  const names = Object.fromEntries(rows.map((r) => [String(r.id), r.name]));
  const regs = await getRegs();
  const events = (await getEvents()).map((e) => ({
    ...e,
    reg: Object.entries(regs[e.id] || {}).filter(([id]) => names[id]).map(([id, cat]) => ({ id: Number(id), name: names[id], cat })),
  }));

  return Response.json(
    { events, season: process.env.SEASON_NAME || "Pace3", start: new Date(seasonStartTs() * 1000).toISOString(), weekStart: thisKey, lastSync: meta.lastSync || null, rows },
    { headers: { "Cache-Control": "no-store" } }
  );
};
export const config = { path: "/api/leaderboard" };
