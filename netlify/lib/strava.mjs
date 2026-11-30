import { getStore } from "@netlify/blobs";

const store = () => getStore("liga-lari");
const RUN_TYPES = new Set(["Run", "TrailRun", "VirtualRun", "Walk"]);

// Riwayat dimulai 1 November 2026 (kalau SEASON_START di Netlify lebih baru, tetap dipakai 1 Nov)
const HISTORY_START = "2026-11-01";
export const seasonStartTs = () =>
  Math.floor(Math.min(new Date(process.env.SEASON_START || HISTORY_START).getTime(), new Date(HISTORY_START).getTime()) / 1000);

export async function getMeta() {
  return (await store().get("meta", { type: "json" })) || {};
}

export async function listAthletes() {
  const s = store();
  const { blobs } = await s.list({ prefix: "athlete:" });
  const all = await Promise.all(blobs.map((b) => s.get(b.key, { type: "json" })));
  return all.filter(Boolean);
}

export const saveAthlete = (a) => store().setJSON(`athlete:${a.id}`, a);

export async function exchangeCode(code) {
  const r = await fetch("https://www.strava.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.STRAVA_CLIENT_ID,
      client_secret: process.env.STRAVA_CLIENT_SECRET,
      code,
      grant_type: "authorization_code",
    }),
  });
  if (!r.ok) throw new Error(`Tukar kode gagal (${r.status})`);
  return r.json();
}

async function withFreshToken(a) {
  if (a.expires_at > Date.now() / 1000 + 60) return a;
  const r = await fetch("https://www.strava.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.STRAVA_CLIENT_ID,
      client_secret: process.env.STRAVA_CLIENT_SECRET,
      grant_type: "refresh_token",
      refresh_token: a.refresh_token,
    }),
  });
  if (!r.ok) throw new Error(`Refresh token gagal (${r.status})`);
  const t = await r.json();
  return { ...a, access_token: t.access_token, refresh_token: t.refresh_token, expires_at: t.expires_at };
}

// Tarik semua lari sejak awal musim, simpan hanya angka ringkas (tanpa nama/rute).
export async function syncAthlete(a) {
  try {
    a = await withFreshToken(a);
    if (a.sex === undefined) { // jenis kelamin dari profil Strava (M/F), dipakai hanya untuk memilih karakter
      const ar = await fetch("https://www.strava.com/api/v3/athlete", { headers: { Authorization: `Bearer ${a.access_token}` } });
      if (ar.ok) a = { ...a, sex: (await ar.json()).sex || null };
    }
    const after = seasonStartTs();
    const runs = [], types = {}; // types: semua jenis aktivitas yang terbaca (untuk diagnosa)
    for (let page = 1; page <= 10; page++) {
      const r = await fetch(
        `https://www.strava.com/api/v3/athlete/activities?after=${after}&per_page=200&page=${page}`,
        { headers: { Authorization: `Bearer ${a.access_token}` } }
      );
      if (!r.ok) throw new Error(`Strava API ${r.status}`);
      const batch = await r.json();
      for (const x of batch) {
        const tp = x.sport_type || x.type;
        types[tp] = (types[tp] || 0) + 1;
        { // semua jenis aktivitas dihitung
          runs.push({
            id: x.id,
            date: x.start_date_local,
            distance: x.distance,
            time: x.moving_time,
            elev: x.total_elevation_gain || 0,
          });
        }
      }
      if (batch.length < 200) break;
    }
    a = { ...a, runs, types, from: after, error: null };
  } catch (e) {
    a = { ...a, from: seasonStartTs(), error: String(e.message || e) };
  }
  await saveAthlete(a);
  return a;
}

export async function syncAll() {
  const athletes = await listAthletes();
  await Promise.all(athletes.map(syncAthlete));
  await store().setJSON("meta", { lastSync: Date.now() });
}
