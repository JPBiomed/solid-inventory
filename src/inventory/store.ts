/**
 * Reading and writing items in the pod.
 *
 * Layout: `<pod>/inventory/items/<id>.ttl`, one document per item (why: see
 * model.ts). The folder is in the signed-in person's pod: for a space, that
 * is the space's own account. Nothing here sets access: every item is private
 * until its owner opens it, to a group or to the map, in Backoffice.
 *
 * The kit's two rules hold:
 * - Screens read through `readTurtle` (ETag revalidation, ADR 007), so the
 *   list costs one round trip per item the first time and a 304 after.
 * - Writes never start from what a screen showed: each reads the document
 *   fresh and saves only the difference (solid-client sends a PATCH of the
 *   changed triples), so a field another app added meanwhile is kept.
 */
import {
  createSolidDataset,
  deleteFile,
  FetchError,
  getContainedResourceUrlAll,
  getSolidDataset,
  getThing,
  saveSolidDatasetAt,
  setThing,
  type SolidDataset,
} from "@inrupt/solid-client";
import { authFetch } from "../lib/auth";
import { readTurtle } from "../lib/read";
import { applyItem, datasetToItem, docOf, newId, subjectOf, type Item } from "./model";

const displayFetch: typeof fetch = async (input) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const res = await readTurtle(url);
  // readTurtle hands back `new Response(body)`, whose `url` is "": solid-client
  // resolves IRIs against it and would throw "Invalid base URL".
  if (!res.url) Object.defineProperty(res, "url", { value: url });
  return res;
};

function isNotFound(err: unknown): boolean {
  return err instanceof FetchError && err.statusCode === 404;
}

/** How many item documents are read at once: a big workshop should not open 300 requests together. */
const PARALLEL_READS = 8;

export class InventoryStore {
  /** The items container, ending in `/`. */
  readonly root: string;
  readonly webId: string;

  constructor(podRoot: string, webId = "", folder = "inventory/items/") {
    this.root = new URL(folder, podRoot).href;
    this.webId = webId;
  }

  /** The documents in the items container. */
  protected async listDocs(): Promise<string[]> {
    try {
      const ds = await getSolidDataset(this.root, { fetch: displayFetch });
      return getContainedResourceUrlAll(ds).filter((u) => u.endsWith(".ttl"));
    } catch (err) {
      if (isNotFound(err)) return [];
      throw err;
    }
  }

  protected async read(doc: string): Promise<SolidDataset | null> {
    try {
      return await getSolidDataset(doc, { fetch: displayFetch });
    } catch (err) {
      if (isNotFound(err)) return null;
      throw err;
    }
  }

  protected async readFresh(doc: string): Promise<SolidDataset> {
    try {
      return await getSolidDataset(doc, { fetch: authFetch });
    } catch (err) {
      if (isNotFound(err)) return createSolidDataset();
      throw err;
    }
  }

  protected async write(doc: string, ds: SolidDataset): Promise<void> {
    await saveSolidDatasetAt(doc, ds, { fetch: authFetch });
  }

  protected async remove(doc: string): Promise<void> {
    await deleteFile(doc, { fetch: authFetch });
  }

  /** Every item, newest first. A document that is not an item (or vanished meanwhile) is skipped. */
  async load(): Promise<Item[]> {
    const docs = await this.listDocs();
    const items: Item[] = [];
    for (let i = 0; i < docs.length; i += PARALLEL_READS) {
      const batch = await Promise.all(docs.slice(i, i + PARALLEL_READS).map(async (doc) => {
        const ds = await this.read(doc);
        return ds ? datasetToItem(ds, doc) : null;
      }));
      for (const item of batch) if (item) items.push(item);
    }
    return items.sort((a, b) => (b.created?.getTime() ?? 0) - (a.created?.getTime() ?? 0));
  }

  newItemId(): string {
    return subjectOf(`${this.root}${newId()}.ttl`);
  }

  /** Saves one item; an item without an id gets a document of its own. Returns it as saved. */
  async save(item: Item, now = new Date()): Promise<Item> {
    const saved = { ...item, id: item.id || this.newItemId() };
    const doc = docOf(saved.id);
    let ds = await this.readFresh(doc);
    const thing = applyItem(getThing(ds, saved.id), saved, { now, creator: this.webId || undefined });
    ds = setThing(ds, thing);
    await this.write(doc, ds);
    return datasetToItem(ds, doc) ?? saved;
  }

  /** Deletes the item's document, and with it whatever other apps wrote there. */
  async delete(item: Item): Promise<void> {
    await this.remove(docOf(item.id));
  }
}

/** The same app with nothing leaving the tab: `?demo`. Gone on reload. */
export class DemoStore extends InventoryStore {
  private docs = new Map<string, SolidDataset>();

  constructor() {
    super("https://demo.invalid/", "https://demo.invalid/profile/card#me");
  }

  protected async listDocs(): Promise<string[]> {
    return [...this.docs.keys()];
  }

  protected async read(doc: string): Promise<SolidDataset | null> {
    return this.docs.get(doc) ?? null;
  }

  protected async readFresh(doc: string): Promise<SolidDataset> {
    return this.docs.get(doc) ?? createSolidDataset();
  }

  protected async write(doc: string, ds: SolidDataset): Promise<void> {
    this.docs.set(doc, ds);
  }

  protected async remove(doc: string): Promise<void> {
    this.docs.delete(doc);
  }
}
