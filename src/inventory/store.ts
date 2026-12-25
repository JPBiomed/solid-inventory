/**
 * Reading and writing items in the pod.
 *
 * Layout: `<pod>/inventory/items/<id>.ttl`, one document per item (why: see
 * model.ts), and `<pod>/inventory/photos/<id>.jpg` for photos, linked from
 * the item with `schema:image`. Photos sit in a folder of their own so the
 * items folder lists only items, and so Backoffice can open the photos and
 * an item together, or the items without the photos. The folder is in the signed-in person's pod: for a space, that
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
  overwriteFile,
  getSolidDataset,
  getThing,
  saveSolidDatasetAt,
  setThing,
  type SolidDataset,
} from "@inrupt/solid-client";
import { authFetch } from "../lib/auth";
import { readTurtle } from "../lib/read";
import { applyItem, datasetToItem, docOf, newId, splitMachine, subjectOf, type Item } from "./model";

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
  /** The photos container, ending in `/`. */
  readonly photosRoot: string;
  readonly webId: string;
  /** Called after a machine is saved: `main.ts` adds them to the type index. */
  onSaved: () => void = () => undefined;
  /** Photo URL → object URL, so a photo is fetched once per session, not once per screen. */
  private photoCache = new Map<string, Promise<string>>();

  constructor(podRoot: string, webId = "", folder = "inventory/") {
    this.root = new URL(`${folder}items/`, podRoot).href;
    this.photosRoot = new URL(`${folder}photos/`, podRoot).href;
    this.webId = webId;
  }

  /** Is this one of this app's photo files (rather than a picture on the web another app linked)? */
  ownsPhoto(url: string): boolean {
    return url.startsWith(this.photosRoot);
  }

  protected async putPhoto(url: string, photo: Blob): Promise<void> {
    await overwriteFile(url, photo, { contentType: photo.type || "image/jpeg", fetch: authFetch });
  }

  protected async fetchPhoto(url: string): Promise<Blob> {
    const res = await authFetch(url);
    if (!res.ok) throw new Error(`photo answered ${res.status}`);
    return res.blob();
  }

  /** Saves a photo as a file of its own; returns its URL, to put in the item's `photos`. */
  async addPhoto(photo: Blob): Promise<string> {
    const ext = photo.type === "image/png" ? "png" : photo.type === "image/webp" ? "webp" : photo.type === "image/heic" ? "heic" : "jpg";
    const url = `${this.photosRoot}${newId()}.${ext}`;
    await this.putPhoto(url, photo);
    return url;
  }

  /** Deletes a photo file this app made. A link to a picture elsewhere is left alone; a file already gone is fine. */
  async removePhoto(url: string): Promise<void> {
    if (!this.ownsPhoto(url)) return;
    try {
      await this.remove(url);
    } catch (err) {
      if (!isNotFound(err)) throw err;
    }
    this.photoCache.delete(url);
  }

  /**
   * What an `<img src>` can show. A private photo needs the session's token,
   * which an `<img>` can't send, so it is fetched here and handed over as an
   * object URL. A photo that can't be fetched gives its own URL back, so a
   * public picture on the web still shows.
   */
  photoSrc(url: string): Promise<string> {
    let src = this.photoCache.get(url);
    if (!src) {
      src = this.fetchPhoto(url).then((blob) => URL.createObjectURL(blob), () => url);
      this.photoCache.set(url, src);
    }
    return src;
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
    if (saved.kind === "machine") this.onSaved();
    return datasetToItem(ds, doc) ?? saved;
  }

  /**
   * Saves an item, and several identical machines as one record each. The
   * copies go first: if one fails, those already made are taken back and the
   * original still says how many there are, so trying again adds no doubles.
   */
  async saveEach(item: Item, now = new Date()): Promise<Item[]> {
    const [first, ...copies] = splitMachine(item);
    const made: Item[] = [];
    try {
      for (const copy of copies) made.push(await this.save(copy, now));
      return [await this.save(first, now), ...made];
    } catch (err) {
      await Promise.all(made.map((m) => this.delete(m).catch(() => undefined)));
      throw err;
    }
  }

  /** Deletes the item's document, whatever other apps wrote there, and its photos. */
  async delete(item: Item): Promise<void> {
    await this.remove(docOf(item.id));
    // After the document: a photo left over is only wasted space, an item pointing at a deleted photo is a broken record.
    await Promise.all(item.photos.map((p) => this.removePhoto(p).catch(() => undefined)));
  }
}

/** The same app with nothing leaving the tab: `?demo`. Gone on reload. */
export class DemoStore extends InventoryStore {
  private docs = new Map<string, SolidDataset>();
  readonly photoFiles = new Map<string, Blob>();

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
    this.photoFiles.delete(doc);
  }

  protected async putPhoto(url: string, photo: Blob): Promise<void> {
    this.photoFiles.set(url, photo);
  }

  protected async fetchPhoto(url: string): Promise<Blob> {
    const blob = this.photoFiles.get(url);
    if (!blob) throw new Error("no such photo");
    return blob;
  }
}
