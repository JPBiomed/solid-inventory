/**
 * From a pasted link or a typed model to a proposed record.
 *
 * The real lookup lives in Maps of Making, not here (maps_of_making#112): it
 * checks the shared model catalogue first and only reads the manufacturer's
 * page when the model is new, then keeps what it found for the next space.
 * A browser could not do that part anyway: manufacturers' pages refuse to be
 * read from another site, and reading one well takes a model with a key.
 *
 * Until that endpoint exists (`LOOKUP_ENDPOINT` empty), and whenever it can't
 * be reached, `guessFromInput` fills in what the link or the words say on
 * their own: the maker from the address, the model from the page's path, the
 * kind of machine from known words. A proposal is always shown for review
 * before anything is written, so a weak guess costs a correction, not a
 * wrong record.
 */
import { LOOKUP_ENDPOINT } from "../config";
import { cleanUrl } from "./model";
import { guessType, typeOf, type Kind } from "./types";

export interface Proposal {
  kind: Kind;
  name: string;
  make: string;
  model: string;
  typeUrl: string;
  processes: string[];
  productPage: string;
  manuals: string[];
  catalogueModel: string;
  /** Where the proposal came from: the catalogue, the maker's page, or this app's own guess. */
  from: "catalogue" | "page" | "guess";
  /** One line for the review screen when something did not go as planned. */
  note?: string;
}

/** Manufacturers by web address. A guess, so only makers common in fablabs. */
const MAKERS: [RegExp, string][] = [
  [/(^|\.)prusa3d\.com$/, "Prusa Research"],
  [/(^|\.)bambulab\.com$/, "Bambu Lab"],
  [/(^|\.)creality\.com$/, "Creality"],
  [/(^|\.)ultimaker\.com$/, "UltiMaker"],
  [/(^|\.)formlabs\.com$/, "Formlabs"],
  [/(^|\.)elegoo\.com$/, "Elegoo"],
  [/(^|\.)anycubic\.com$/, "Anycubic"],
  [/(^|\.)troteclaser\.com$|(^|\.)trotec\.[a-z.]+$/, "Trotec"],
  [/(^|\.)epiloglaser\.[a-z.]+$/, "Epilog Laser"],
  [/(^|\.)glowforge\.com$/, "Glowforge"],
  [/(^|\.)xtool\.com$/, "xTool"],
  [/(^|\.)carbide3d\.com$/, "Carbide 3D"],
  [/(^|\.)shapertools\.com$/, "Shaper Tools"],
  [/(^|\.)rolanddg[a-z]*\.[a-z.]+$/, "Roland DG"],
  [/(^|\.)silhouetteamerica\.com$/, "Silhouette"],
  [/(^|\.)cricut\.com$/, "Cricut"],
  [/(^|\.)brother\.[a-z.]+$/, "Brother"],
  [/(^|\.)bernina\.com$/, "Bernina"],
  [/(^|\.)festool\.[a-z.]+$/, "Festool"],
  [/(^|\.)makita\.[a-z.]+$/, "Makita"],
  [/(^|\.)bosch-(diy|professional|pt)\.com$|(^|\.)boschtools\.com$/, "Bosch"],
  [/(^|\.)dewalt\.[a-z.]+$/, "DeWalt"],
  [/(^|\.)metabo\.[a-z.]+$/, "Metabo"],
  [/(^|\.)milwaukeetool\.[a-z.]+$/, "Milwaukee"],
  [/(^|\.)weller-tools\.com$|(^|\.)weller\.[a-z.]+$/, "Weller"],
  [/(^|\.)hakko\.com$/, "Hakko"],
  [/(^|\.)rigol\.com$|(^|\.)rigolna\.com$/, "Rigol"],
];

/** Sites that hold manuals or repair guides rather than products. */
const MANUAL_SITES = /(^|\.)(ifixit\.com|manualslib\.com|manua\.ls|manualzz\.com)$/;

/** Path words that never name a model. */
const NOISE = new Set(["en", "fr", "nl", "de", "us", "uk", "eu", "be", "product", "products", "produit", "produits", "shop", "store", "p", "item", "items", "en-us", "en-gb", "fr-fr", "nl-nl", "nl-be", "fr-be", "www", "html", "index", "category", "c", "3d-printers", "printers", "machines", "tools"]);

function titleCase(words: string): string {
  return words.replace(/\b([a-z])/g, (m) => m.toUpperCase());
}

/** The most specific path segment, as words: `/en/product/original-prusa-mk4/` → "Original Prusa Mk4". */
function modelFromPath(pathname: string): string {
  const segments = pathname
    .split("/")
    .map((s) => decodeURIComponent(s).replace(/\.(html?|php|aspx?)$/i, "").toLowerCase())
    .filter((s) => s && !NOISE.has(s) && !/^\d+$/.test(s) && s.length < 80);
  const last = segments.at(-1);
  return last ? titleCase(last.replace(/[-_+]+/g, " ").trim()) : "";
}

/** The first URL in a piece of shared text ("Look at this https://…"). */
export function firstUrl(text: string): string {
  return text.match(/https?:\/\/[^\s<>"']+/i)?.[0] ?? "";
}

/** What can be said from the input alone, without reading any page. */
export function guessFromInput(input: { url?: string; text?: string }): Proposal {
  const rawUrl = input.url?.trim() || firstUrl(input.text ?? "");
  const url = rawUrl ? cleanUrl(rawUrl) : "";
  const words = (input.text ?? "").replace(rawUrl, "").trim();
  let make = "";
  let model = "";
  let productPage = "";
  const manuals: string[] = [];

  if (url) {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");
    if (MANUAL_SITES.test(host)) manuals.push(url);
    else {
      productPage = url;
      make = MAKERS.find(([re]) => re.test(host))?.[1] ?? "";
    }
    model = modelFromPath(u.pathname);
    // "Original Prusa Mk4" from prusa3d.com: the make is already said.
    if (make && model.toLowerCase().startsWith(make.split(" ")[0].toLowerCase())) model = model.slice(make.split(" ")[0].length).trim() || model;
  }

  if (words) {
    // Typed "Prusa MK4": a known maker as the first word is the make.
    const known = MAKERS.map(([, name]) => name).find((name) => words.toLowerCase().startsWith(name.split(" ")[0].toLowerCase() + " "));
    if (known && !make) {
      make = known;
      model = words.slice(known.split(" ")[0].length).trim();
    } else if (!model) model = words;
  }

  const type = guessType([words, model, make, url].join(" "));
  return {
    kind: type?.kind ?? "machine",
    name: "",
    make,
    model,
    typeUrl: type?.url ?? "",
    processes: type?.processes ?? [],
    productPage,
    manuals,
    catalogueModel: "",
    from: "guess",
  };
}

function isProposalLike(v: unknown): v is Partial<Proposal> {
  return typeof v === "object" && v !== null;
}

const s = (v: unknown) => (typeof v === "string" ? v : "");
const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

/**
 * Asks Maps of Making; falls back to the guess when there is no endpoint, it
 * can't be reached or answers nonsense. Never throws: someone adding a
 * machine should always reach the review screen.
 */
export async function lookup(
  input: { url?: string; text?: string },
  opts: { endpoint?: string; fetchImpl?: typeof fetch } = {}
): Promise<Proposal> {
  const guess = guessFromInput(input);
  const endpoint = opts.endpoint ?? LOOKUP_ENDPOINT;
  if (!endpoint) return guess;
  const fetchImpl = opts.fetchImpl ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  try {
    const res = await fetchImpl(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ url: input.url || firstUrl(input.text ?? "") || undefined, text: input.text || undefined }),
    });
    if (!res.ok) throw new Error(`lookup answered ${res.status}`);
    const body: unknown = await res.json();
    if (!isProposalLike(body)) throw new Error("lookup answered something that is not a record");
    const typeUrl = s(body.typeUrl) || guess.typeUrl;
    const kind = body.kind === "tool" || body.kind === "machine" ? body.kind : typeOf({ typeUrl, processes: [] })?.kind ?? guess.kind;
    return {
      kind,
      name: s(body.name),
      make: s(body.make) || guess.make,
      model: s(body.model) || guess.model,
      typeUrl,
      processes: list(body.processes).length ? list(body.processes) : guess.processes,
      productPage: s(body.productPage) || guess.productPage,
      manuals: [...new Set([...list(body.manuals), ...guess.manuals])],
      catalogueModel: s(body.catalogueModel),
      from: body.from === "catalogue" ? "catalogue" : "page",
    };
  } catch (err) {
    console.warn("Lookup failed, using the guess", err);
    return { ...guess, note: "Maps of Making could not be asked just now, so this is only what the link or the words say." };
  }
}
