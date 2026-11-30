import { sessionFrom } from "../lib/admin.mjs";

// GET /api/me -> { name } nama Strava pelari yang sedang login (atau null)
export default async (req) => {
  const s = sessionFrom(req);
  return Response.json({ name: s ? s.name : null, id: s ? s.id : null }, { headers: { "Cache-Control": "no-store" } });
};
export const config = { path: "/api/me" };
