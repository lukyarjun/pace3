import { createHmac, timingSafeEqual } from "node:crypto";
import { getStore } from "@netlify/blobs";

const TTL = 12 * 3600e3; // sesi admin 12 jam
const secret = () => `${process.env.ADMIN_SECRET || ""}|${process.env.ADMIN_PASSWORD || ""}|${process.env.STRAVA_CLIENT_SECRET || ""}`;
const sig = (p) => createHmac("sha256", secret()).update(p).digest("base64url");
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };

export const adminConfigured = () => !!process.env.ADMIN_PASSWORD;
export const checkPassword = (pw) => adminConfigured() && same(pw || "", process.env.ADMIN_PASSWORD);
export function makeToken() {
  const p = Buffer.from(JSON.stringify({ exp: Date.now() + TTL })).toString("base64url");
  return `${p}.${sig(p)}`;
}
export function isAdmin(req) {
  if (!adminConfigured()) return false;
  const t = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const [p, s] = t.split(".");
  if (!p || !s || !same(s, sig(p))) return false;
  try { return JSON.parse(Buffer.from(p, "base64url").toString()).exp > Date.now(); } catch { return false; }
}


// Menu latihan mingguan: plans[athleteId][weekMonday] = [7 hari: {t,km,pace,note} | null]
export const RUN_TYPES = ["easy", "tempo", "interval", "long", "recovery", "fartlek", "hill", "prog", "race", "cross", "strength", "rest"];
export const getPlans = async () => (await getStore("liga-lari").get("plans", { type: "json" })) || {};
export const savePlans = (p) => getStore("liga-lari").setJSON("plans", p);

// Sesi pelari (cookie bertanda tangan) dipakai agar nama obrolan otomatis dari Strava
export const signData = (obj) => { const p = Buffer.from(JSON.stringify(obj)).toString("base64url"); return `${p}.${sig(p)}`; };
export function readSigned(tok) {
  const [p, s] = String(tok || "").split(".");
  if (!p || !s || !same(s, sig(p))) return null;
  try { const o = JSON.parse(Buffer.from(p, "base64url").toString()); return o.exp > Date.now() ? o : null; } catch { return null; }
}
export function sessionFrom(req) {
  const m = (req.headers.get("cookie") || "").match(/(?:^|;\s*)p3s=([^;]+)/);
  return m ? readSigned(decodeURIComponent(m[1])) : null;
}
