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
export const RUN_TYPES = ["easy", "tempo", "interval", "long", "recovery", "fartlek", "hill", "prog", "race", "raceevent", "cross", "strength", "rest"];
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

// Pace dari HP bisa berupa 5:30, 5.30, 5,30 atau 530 -> selalu jadi m:dd ("" bila tidak valid)
export function normPace(v) {
  let s = String(v || "").trim().replace(/[.,;\s]+/g, ":");
  if (/^\d{3,4}$/.test(s)) s = s.slice(0, -2) + ":" + s.slice(-2);
  return /^\d{1,2}:[0-5]\d$/.test(s) ? s : "";
}
export const normKm = (v) => Math.round(Number(String(v ?? "").replace(",", ".")) * 10) / 10;

// Race event (diisi coach). Jenis race: lihat EVENT_TYPES
// tingkatan (bawah -> atas): nonmajor = Non-Major, major = Major Indo, cert = Certified Course (1 bintang), label = Road Label (2 bintang)
export const EVENT_TYPES = ["nonmajor", "major", "cert", "label"];
export const EVENT_CATS = ["5K", "10K", "HM", "FM"];
const DEFAULT_EVENTS = [
  { id: "bfi-run", n: "BFI Run", s: "2027-05-30", e: "2027-05-30", type: "" },
  { id: "jakim", n: "Jakim", s: "2027-06-12", e: "2027-06-13", type: "" },
];
export const getEvents = async () => (await getStore("liga-lari").get("events", { type: "json" })) || DEFAULT_EVENTS;
export const saveEvents = (e) => getStore("liga-lari").setJSON("events", e);
// pendaftaran: regs[eventId][athleteId] = "5K" | "10K" | "HM" | "FM"
export const getRegs = async () => (await getStore("liga-lari").get("evregs", { type: "json" })) || {};
export const saveRegs = (r) => getStore("liga-lari").setJSON("evregs", r);
