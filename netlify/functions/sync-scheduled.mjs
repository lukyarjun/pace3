import { syncAll } from "../lib/strava.mjs";

export default async () => { await syncAll(); };
export const config = { schedule: "0 * * * *" }; // tiap jam
