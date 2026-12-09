/** Neon connection strings for `npm run deploy:env -- --neon`. */

export const APP_ROLE = "growtern_app";

/** Check a Neon owner connection string and return it parsed. */
export function parseNeonUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw.trim().replace(/^psql\s+/, "").replace(/^'|'$/g, ""));
  } catch {
    throw new Error("That is not a connection string. Copy the one that starts with postgresql:// from the Neon dashboard.");
  }
  if (!/^postgres(ql)?:$/.test(url.protocol)) throw new Error("The connection string must start with postgresql://");
  if (!/(^|\.)neon\.tech$/i.test(url.hostname)) throw new Error(`${url.hostname} is not a Neon host (…neon.tech).`);
  if (!url.username || !url.password) throw new Error("The connection string has no user name or password. In Neon, click Show password before copying.");
  if (decodeURIComponent(url.username) === APP_ROLE) throw new Error(`Paste the owner's connection string (for example neondb_owner), not ${APP_ROLE}.`);
  return url;
}
