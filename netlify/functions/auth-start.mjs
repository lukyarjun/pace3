export default async (req) => {
  const origin = new URL(req.url).origin;
  const url = new URL("https://www.strava.com/oauth/authorize");
  url.search = new URLSearchParams({
    client_id: process.env.STRAVA_CLIENT_ID,
    response_type: "code",
    redirect_uri: `${origin}/api/callback`,
    approval_prompt: "auto",
    scope: "read,activity:read_all",
  }).toString();
  return Response.redirect(url.toString(), 302);
};
export const config = { path: "/api/login" };
