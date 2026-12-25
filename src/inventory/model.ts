/**
 * An item (a machine or a tool), and how it maps to and from RDF.
 *
 * Pure functions only, no I/O: `store.ts` reads and writes.
 *
 * Each item is a document of its own, `<pod>/inventory/items/<id>.ttl`, whose
 * subject is `#it`. One document per item rather than one list because the
 * brief (maps_of_making#112) wants several apps to complement the same
 * records over time: a maintenance log, a booking app, the map. With one file
 * each they never rewrite each other's items, and Backoffice can open one
 * machine to a group without opening the rest.
 *
 * For the same reason saving only ever replaces the predicates in `OWNED`:
 * anything another app wrote on the item survives an edit here.
 */
import {
  addDatetime,
  addInteger,
  addStringNoLocale,
  addUrl,
  createThing,
  getDatetime,
  getInteger,
  getStringNoLocale,
  getThing,
  getUrl,
  getUrlAll,
  removeAll,
  removeUrl,
  type SolidDataset,
  type Thing,
} from "@inrupt/solid-client";
import { readLiteral } from "../lib/literal";
import { typeIri, typeOf, type Kind } from "./types";
import { DCT, INV, IOP, MACHINE_STANDARD, RDF_TYPE, SCHEMA } from "./vocab";

/** Is it here to be used? Whether it works today is not said here: that is Maintenance's status record. */
export type Lifecycle = "planned" | "inService" | "retired";

export interface Item {
  /** The subject IRI, `…/items/<id>.ttl#it`. Empty on an item not yet saved. */
  id: string;
  kind: Kind;
  name: string;
  /** OKW "make": the manufacturer. */
  make: string;
  /** OKW "model". */
  model: string;
  /** OKW "equipment type": a Wikipedia URL (see types.ts). */
  typeUrl: string;
  /** The type's address in the shared equipment list; "" on records saved before it existed. */
  typeIri: string;
  /** OKW "manufacturing process": Wikipedia URLs. */
  processes: string[];
  /** The manufacturer's page for this model. */
  productPage: string;
  /** Manuals, repair guides (iFixit), datasheets. */
  manuals: string[];
  /** Photos of this machine, first one shown in the list. Files in the pod (see store.ts). */
  photos: string[];
  /** The model's entry in the Maps of Making catalogue, once it has one. */
  catalogueModel: string;
  /** Where it is: a room, a bench, a shelf. As typed. */
  location: string;
  serial: string;
  /** OKW "condition", free text: "works", "needs a new belt"… */
  condition: string;
  /** Tools only, above 1. Machines are one record each (see `splitMachine`); older records may still carry it. */
  quantity: number;
  /** Written for machines only. */
  lifecycle: Lifecycle;
  /** OKW "last maintained", as typed or as a date. */
  lastMaintained: string;
  notes: string;
  /** How it got here: `manual`, `lookup`, `share`. */
  source: string;
  creator?: string;
  created?: Date;
  modified?: Date;
}

export function emptyItem(kind: Kind = "machine"): Item {
  return {
    id: "", kind, name: "", make: "", model: "", typeUrl: "", typeIri: "", processes: [], productPage: "", manuals: [], photos: [],
    catalogueModel: "", location: "", serial: "", condition: "", quantity: 1, lifecycle: "inService", lastMaintained: "", notes: "", source: "manual",
  };
}

/** The predicates this app writes. Saving replaces these and leaves everything else on the item alone. */
export const OWNED = [
  SCHEMA("name"), SCHEMA("manufacturer"), SCHEMA("model"), SCHEMA("category"), INV("process"), SCHEMA("url"),
  INV("manual"), SCHEMA("image"), INV("catalogueModel"), INV("location"), SCHEMA("serialNumber"), INV("condition"), INV("quantity"),
  INV("lastMaintained"), SCHEMA("description"), DCT("source"), DCT("modified"), INV("equipmentType"), INV("lifecycle"),
];

const LIFECYCLE_IRI: Record<Lifecycle, string> = { planned: INV("Planned"), inService: INV("InService"), retired: INV("Retired") };

const KIND_TYPE: Record<Kind, string> = { machine: INV("Machine"), tool: INV("Tool") };

/** The subject of the item stored in the document at `docUrl`. */
export function subjectOf(docUrl: string): string {
  return `${docUrl}#it`;
}

export function docOf(id: string): string {
  return id.replace(/#.*$/, "");
}

/**
 * Text written by another app may carry a language tag; `getStringNoLocale`
 * alone would show it as blank (see src/lib/literal.ts).
 */
const text = (t: Thing, p: string) => readLiteral(t, p, ["en", "fr", "nl"]) ?? "";

export function thingToItem(t: Thing): Item {
  const types = getUrlAll(t, RDF_TYPE);
  const q = getInteger(t, INV("quantity"));
  return {
    id: t.url,
    kind: types.includes(KIND_TYPE.tool) ? "tool" : "machine",
    name: text(t, SCHEMA("name")),
    make: text(t, SCHEMA("manufacturer")),
    model: text(t, SCHEMA("model")),
    typeUrl: getUrl(t, SCHEMA("category")) ?? "",
    typeIri: getUrl(t, INV("equipmentType")) ?? "",
    processes: getUrlAll(t, INV("process")),
    productPage: getUrl(t, SCHEMA("url")) ?? "",
    manuals: getUrlAll(t, INV("manual")),
    photos: getUrlAll(t, SCHEMA("image")),
    catalogueModel: getUrl(t, INV("catalogueModel")) ?? "",
    location: text(t, INV("location")),
    serial: text(t, SCHEMA("serialNumber")),
    condition: text(t, INV("condition")),
    quantity: q && q > 0 ? q : 1,
    lifecycle: (Object.keys(LIFECYCLE_IRI) as Lifecycle[]).find((k) => LIFECYCLE_IRI[k] === getUrl(t, INV("lifecycle"))) ?? "inService",
    lastMaintained: text(t, INV("lastMaintained")),
    notes: text(t, SCHEMA("description")),
    source: getStringNoLocale(t, DCT("source")) ?? "",
    creator: getUrl(t, DCT("creator")) ?? undefined,
    created: getDatetime(t, DCT("created")) ?? undefined,
    modified: getDatetime(t, DCT("modified")) ?? undefined,
  };
}

/** The item in a document, or null when the document holds none. */
export function datasetToItem(ds: SolidDataset, docUrl: string): Item | null {
  const t = getThing(ds, subjectOf(docUrl));
  return t ? thingToItem(t) : null;
}

/** Only http(s) links are written as IRIs; anything else typed in a link field is dropped. */
export function cleanUrl(value: string): string {
  const v = value.trim();
  if (!v) return "";
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`;
  try {
    const u = new URL(withScheme);
    return u.protocol === "http:" || u.protocol === "https:" ? u.href : "";
  } catch {
    return "";
  }
}

/**
 * The item written onto `existing` (or a new Thing): this app's predicates
 * replaced, everything else kept. `rdf:type` keeps any type another app added
 * and only swaps machine/tool.
 */
export function applyItem(existing: Thing | null, item: Item, opts: { now: Date; creator?: string }): Thing {
  let t = existing ?? createThing({ url: item.id });
  for (const p of OWNED) t = removeAll(t, p);
  // Types: keep others', set ours.
  const others = getUrlAll(t, RDF_TYPE).filter((u) => !Object.values(KIND_TYPE).includes(u));
  t = removeAll(t, RDF_TYPE);
  for (const u of [...new Set([...others, IOP("Equipment"), SCHEMA("IndividualProduct"), KIND_TYPE[item.kind]])]) t = addUrl(t, RDF_TYPE, u);

  const str = (p: string, v: string) => {
    if (v.trim()) t = addStringNoLocale(t, p, v.trim());
  };
  const url = (p: string, v: string) => {
    const u = cleanUrl(v);
    if (u) t = addUrl(t, p, u);
  };
  str(SCHEMA("name"), item.name || makeModel(item));
  str(SCHEMA("manufacturer"), item.make);
  str(SCHEMA("model"), item.model);
  url(SCHEMA("category"), item.typeUrl);
  const known = typeOf(item);
  const equipmentType = item.typeIri || (known ? typeIri(known) : "");
  url(INV("equipmentType"), equipmentType);
  for (const p of new Set(item.processes)) url(INV("process"), p);
  url(SCHEMA("url"), item.productPage);
  for (const m of new Set(item.manuals)) url(INV("manual"), m);
  // Order matters (the first is the list's thumbnail) and RDF keeps none, so
  // the order is not promised to survive another app's rewrite: good enough
  // for a thumbnail, and nothing else depends on it.
  for (const ph of new Set(item.photos)) url(SCHEMA("image"), ph);
  url(INV("catalogueModel"), item.catalogueModel);
  str(INV("location"), item.location);
  str(SCHEMA("serialNumber"), item.serial);
  str(INV("condition"), item.condition);
  if (item.quantity > 1) t = addInteger(t, INV("quantity"), Math.floor(item.quantity));
  if (item.kind === "machine") t = addUrl(t, INV("lifecycle"), LIFECYCLE_IRI[item.lifecycle]);
  // Said only when true: a machine whose type nobody chose does not follow the standard yet.
  t = removeUrl(t, DCT("conformsTo"), MACHINE_STANDARD);
  if (item.kind === "machine" && equipmentType && item.quantity <= 1) t = addUrl(t, DCT("conformsTo"), MACHINE_STANDARD);
  str(INV("lastMaintained"), item.lastMaintained);
  str(SCHEMA("description"), item.notes);
  str(DCT("source"), item.source);
  // Created and by whom: written once, never replaced (they are not in OWNED).
  if (!getDatetime(t, DCT("created"))) t = addDatetime(t, DCT("created"), opts.now);
  if (opts.creator && !getUrl(t, DCT("creator"))) t = addUrl(t, DCT("creator"), opts.creator);
  t = addDatetime(t, DCT("modified"), opts.now);
  return t;
}

export function newId(): string {
  const alphabet = "abcdefghijkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

/** Make and model as one line: "Prusa Research MK4". */
export function makeModel(item: Pick<Item, "make" | "model">): string {
  return [item.make, item.model].filter(Boolean).join(" ");
}

/**
 * The item's own name, or "" when it only has the one composed from make and
 * model. Saving writes that composed name (other apps and the map read
 * `schema:name`), so reading it back must not take it for one the person
 * chose: the form would freeze it, and changing the model would leave the old
 * one in the name.
 */
export function ownName(item: Item): string {
  return item.name && item.name !== makeModel(item) ? item.name : "";
}

/** "Prusa Research MK4" when there is no name of its own. */
export function displayName(item: Item): string {
  return item.name || makeModel(item) || "Unnamed item";
}

/**
 * Several identical machines as one record each, because one of three
 * printers can be broken, booked or sold while the others are not. The first
 * keeps the record, its photos and what other apps added. The copies leave
 * out what is true of one machine only: serial number, condition, service
 * date, and photos (deleting a machine deletes its photo files, so two
 * records must not share one). Tools stay a set with a quantity.
 */
export function splitMachine(item: Item): Item[] {
  if (item.kind === "tool" || item.quantity <= 1) return [item];
  const first = { ...item, quantity: 1 };
  const copies = Array.from({ length: item.quantity - 1 }, (_, i) => ({
    ...first, id: "", name: `${displayName(item)} (${i + 2})`, serial: "", condition: "", lastMaintained: "", photos: [],
  }));
  return [first, ...copies];
}

export function matchesQuery(item: Item, q: string): boolean {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  return [item.name, item.make, item.model, item.location, item.serial, item.notes, item.condition]
    .some((v) => v.toLowerCase().includes(needle));
}

/** Every place in use, sorted, with how many items are there. */
export function placeCounts(items: Item[]): [string, number][] {
  const counts = new Map<string, number>();
  for (const i of items) if (i.location) counts.set(i.location, (counts.get(i.location) ?? 0) + 1);
  return [...counts].sort((a, b) => a[0].localeCompare(b[0]));
}
