/** Suggested domains from SRS §4.3 — advisory only, never block. */
export const SUGGESTED_URL_DOMAINS = [
  "github.com",
  "gist.github.com",
  "replit.com",
  "codesandbox.io",
  "stackblitz.com",
  "drive.google.com",
  "dropbox.com",
  "onedrive.live.com",
] as const;

export function detectSuggestedDomain(url: string): string | null {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "").toLowerCase();
    for (const d of SUGGESTED_URL_DOMAINS) {
      if (host === d || host.endsWith(`.${d}`)) return d;
    }
    return null;
  } catch {
    return null;
  }
}
