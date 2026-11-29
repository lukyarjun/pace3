import { signData } from "../lib/admin.mjs";
import { exchangeCode, listAthletes, saveAthlete, syncAthlete } from "../lib/strava.mjs";

const MAX = Number(process.env.MAX_ATHLETES || 10);

export default async (req) => {
  const q = new URL(req.url).searchParams;
  const back = (msg) => Response.redirect(new URL(`/?${msg}`, req.url).toString(), 302);

  if (q.get("error") || !q.get("code")) { console.log("callback: ditolak", q.get("error")); return back("status=ditolak"); }
  if (!(q.get("scope") || "").includes("activity:read")) { console.log("callback: izin kurang, scope =", q.get("scope")); return back("status=izin-kurang"); }

  try {
    const existing = await listAthletes();
    const t = await exchangeCode(q.get("code"));
    const isNew = !existing.some((a) => a.id === t.athlete.id);
    if (isNew && existing.length >= MAX) { console.log("callback: penuh", existing.length, "dari", MAX); return back("status=penuh"); }

    const prev = existing.find((a) => a.id === t.athlete.id);
    const first = t.athlete.firstname || "Pelari";
    const last = (t.athlete.lastname || "").trim();
    const athlete = {
      id: t.athlete.id,
      name: last ? `${first} ${last[0]}.` : first,
      access_token: t.access_token,
      refresh_token: t.refresh_token,
      expires_at: t.expires_at,
      runs: prev?.runs || [],
      ...(t.athlete.sex ? { sex: t.athlete.sex } : prev && prev.sex !== undefined ? { sex: prev.sex } : {}),
    };
    await saveAthlete(athlete);
    await syncAthlete(athlete);
    console.log("callback: berhasil,", athlete.name, ", sex =", athlete.sex ?? "kosong");
    const tok = signData({ id: athlete.id, name: athlete.name, exp: Date.now() + 90 * 864e5 });
    return new Response(null, { status: 302, headers: { Location: new URL("/?status=ok", req.url).toString(), "Set-Cookie": `p3s=${encodeURIComponent(tok)}; Path=/; Max-Age=7776000; HttpOnly; Secure; SameSite=Lax` } });
  } catch (e) {
    console.error("callback: GAGAL,", e && e.message ? e.message : e);
    return back("status=gagal");
  }
};
export const config = { path: "/api/callback" };
