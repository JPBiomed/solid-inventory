/**
 * Everything an app built from this kit is expected to change.
 *
 * Keeping these here rather than scattered through the code is what makes the
 * rest of `src/lib/` copyable between apps without a diff.
 */

/** Shown on the provider's consent screen. Name the app, not the kit. */
export const APP_NAME = "Inventory";

/**
 * Stable across reloads so `restorePreviousSession` can find the session again.
 *
 * It must be UNIQUE PER APP. Two apps served from the same origin with the same
 * id share Inrupt's session storage and clobber each other's tokens — the bug
 * that forced valisette and the backoffice onto separate subdomains. Distinct
 * ids plus distinct origins is belt and braces; distinct ids alone is the part
 * you control from here.
 */
export const SESSION_ID = "mom-inventory";

/**
 * Prefilled in the login field. Either an OIDC issuer URL or a WebID works —
 * `loginWithIdentifier` accepts both. An issuer is the friendlier default: most
 * people know where their pod lives, not what their WebID is.
 */
export const DEFAULT_IDENTIFIER = "https://pod.mapsofmaking.org/";

/**
 * Maps of Making's equipment lookup (maps_of_making#112): checks the shared
 * model catalogue, reads the maker's page for a new model, answers a proposed
 * record. Empty until that endpoint ships; the app then fills in what the link
 * or the words say on their own (src/inventory/lookup.ts).
 */
export const LOOKUP_ENDPOINT = "";
