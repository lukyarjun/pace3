import { adminConfigured, checkPassword, makeToken } from "../lib/admin.mjs";

export default async (req) => {
  if (req.method !== "POST") return new Response("bad", { status: 405 });
  if (!adminConfigured()) return Response.json({ error: "ADMIN_PASSWORD belum diatur di Netlify." }, { status: 503 });
  let b = {};
  try { b = await req.json(); } catch {}
  if (!checkPassword(String(b.password || ""))) {
    await new Promise((r) => setTimeout(r, 900)); // pelambat tebak-tebakan sandi
    return Response.json({ error: "Kamu bukan Coach, gausah coba-coba yaa!" }, { status: 401 });
  }
  return Response.json({ token: makeToken() }, { headers: { "Cache-Control": "no-store" } });
};
export const config = { path: "/api/admin/login" };
