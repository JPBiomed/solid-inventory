/**
 * Getting a machine in from wherever you see it, mostly a phone.
 *
 * Installed from Chrome on Android, the app appears in the share menu
 * (`share_target` in `public/manifest.webmanifest`). Sharing a manufacturer's
 * page, an iFixit guide or a shop listing opens `/share-target?title=&text=&url=`,
 * which `main.ts` turns into `#/new?url=…&text=…`: the add screen, already
 * looking it up.
 */

/** The manifest's `share_target.action`. */
export const SHARE_TARGET_PATH = "/share-target";

/** The add route for something shared. */
export function captureRoute(input: { text?: string; url?: string; title?: string }): string {
  const params = new URLSearchParams();
  // Chrome puts the link in `text` more often than in `url`.
  const url = input.url?.trim() || input.text?.match(/https?:\/\/[^\s<>"']+/i)?.[0] || "";
  if (url) params.set("url", url);
  const words = [input.title, input.text].filter(Boolean).join(" ").replace(url, "").replace(/\s+/g, " ").trim();
  if (words) params.set("text", words);
  params.set("source", "share");
  return `/new?${params}`;
}

/**
 * The hash route for an Android share-target launch, or null when the address
 * is not one. A path of its own rather than a flag on `/`: sign-in returns to
 * `/?code=&state=`, which must never be taken for a share.
 */
export function shareTargetRoute(pathname: string, search: string): string | null {
  if (pathname !== SHARE_TARGET_PATH) return null;
  const q = new URLSearchParams(search);
  const text = q.get("text") ?? "";
  const url = q.get("url") ?? "";
  const title = q.get("title") ?? "";
  if (!text && !url && !title) return null;
  return captureRoute({ text, url, title });
}
