/**
 * One item: what is known about it, and the form to change it.
 */
import { displayName, makeModel, ownName, type Item } from "../model";
import { registerRoute, type Ctx } from "../routes";
import { typeOf } from "../types";
import { ICON } from "../icons";
import { $, busy, byShortId, esc, itemHref, kindIcon, renderFrame, toast } from "../ui";
import { LIFECYCLE_LABEL, renderItemForm, savedMessage, wireItemForm } from "./form";

function notFound(ctx: Ctx): void {
  renderFrame(ctx, { title: "Not found", body: `<p class="lead">This item may have been deleted.</p><p><a href="#/">Back to the inventory</a></p>` });
}

/** The Wikipedia page's title, readable: `…/wiki/Milling_(machining)` → "Milling (machining)". */
function wikiTitle(url: string): string {
  const m = url.match(/\/wiki\/([^?#]+)/);
  return m ? decodeURIComponent(m[1]).replace(/_/g, " ") : url;
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function detail(icon: string, label: string, value: string): string {
  return value ? `<li class="detail">${icon}<div><div class="detail-label">${esc(label)}</div><div>${value}</div></div></li>` : "";
}

const link = (url: string, text: string) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>`;

function renderItem(ctx: Ctx): void {
  const item = byShortId(ctx.items, ctx.params.id);
  if (!item) return notFound(ctx);
  const type = typeOf(item);
  renderFrame(ctx, {
    title: displayName(item),
    back: "#/",
    actions: `
      <a class="button-link ghost small" href="${esc(itemHref(item))}/edit">${ICON.edit}<span>Edit</span></a>
      <button type="button" class="ghost small" id="delete">${ICON.trash}<span>Delete</span></button>`,
    body: `
      ${item.photos.length ? `<div class="photo-gallery">${item.photos.map((_, i) => `<img data-photo="${i}" alt="Photo ${i + 1} of ${esc(displayName(item))}" />`).join("")}</div>` : ""}
      <section class="card-section stack">
        <p class="item-kind">${kindIcon(item)} ${item.kind === "tool" ? "Tool" : "Machine"}${item.quantity > 1 ? ` · ${item.quantity} of them` : ""}${item.kind === "machine" && item.lifecycle !== "inService" ? ` · ${LIFECYCLE_LABEL[item.lifecycle]}` : ""}</p>
        <ul class="details">
          ${ownName(item) && makeModel(item) ? detail(ICON.tag, "Make and model", esc(makeModel(item))) : ""}
          ${detail(ICON.box, "Type", item.typeUrl ? link(item.typeUrl, type?.label ?? wikiTitle(item.typeUrl)) : "")}
          ${detail(ICON.wrench, "Process", item.processes.map((p) => link(p, wikiTitle(p))).join(", "))}
          ${detail(ICON.place, "Where it is", esc(item.location))}
          ${detail(ICON.tag, "Serial number", esc(item.serial))}
          ${detail(ICON.wrench, "Condition", esc(item.condition))}
          ${detail(ICON.wrench, "Last maintained", esc(item.lastMaintained))}
          ${detail(ICON.link, "Maker's page", item.productPage ? link(item.productPage, hostOf(item.productPage)) : "")}
          ${detail(ICON.book, "Manuals and guides", item.manuals.map((m) => link(m, hostOf(m))).join("<br />"))}
          ${detail(ICON.box, "In the Maps of Making catalogue", item.catalogueModel ? link(item.catalogueModel, "See the model") : "")}
          ${detail(ICON.note, "Notes", `<span class="pre">${esc(item.notes)}</span>`.replace(/<span class="pre"><\/span>/, ""))}
        </ul>
      </section>
      <p class="hint">${ICON.lock} Private to you. To show it to a team or on the map, open it in Backoffice.</p>
      ${item.created ? `<p class="meta">Added ${esc(item.created.toLocaleDateString())}${item.modified && item.modified.getTime() !== item.created.getTime() ? `, changed ${esc(item.modified.toLocaleDateString())}` : ""}.</p>` : ""}
      <dialog class="sheet" id="confirm-delete">
        <form method="dialog" class="stack">
          <h2>Delete ${esc(displayName(item))}?</h2>
          <p class="hint">This removes it and its photos from your pod, including anything other apps added to it.</p>
          <div class="sheet-actions"><button type="button" class="ghost" data-close>Cancel</button><button type="submit" id="confirm">Delete</button></div>
        </form>
      </dialog>`,
  });
  item.photos.forEach((url, i) => {
    void ctx.store.photoSrc(url).then((src) => {
      const img = ctx.app.querySelector<HTMLImageElement>(`img[data-photo="${i}"]`);
      if (img) img.src = src;
    });
  });
  const dialog = $(ctx.app, "#confirm-delete") as HTMLDialogElement;
  $(ctx.app, "#delete").addEventListener("click", () => dialog.showModal());
  dialog.querySelector("[data-close]")!.addEventListener("click", () => dialog.close());
  dialog.querySelector("form")!.addEventListener("submit", (e) => {
    e.preventDefault();
    void busy(dialog.querySelector<HTMLButtonElement>("#confirm"), async () => {
      await ctx.store.delete(item);
      dialog.close();
      toast(`${displayName(item)} deleted.`);
      ctx.go("/");
    });
  });
}

function renderEdit(ctx: Ctx): void {
  const item = byShortId(ctx.items, ctx.params.id);
  if (!item) return notFound(ctx);
  const back = itemHref(item);
  const opts = {
    submitLabel: "Save",
    cancelHref: back,
    onSave: async (next: Item) => {
      const saved = await ctx.store.saveEach(next);
      toast(savedMessage(saved));
      ctx.go(back.slice(1));
    },
  };
  renderFrame(ctx, { title: `Edit ${displayName(item)}`, back, body: renderItemForm(ctx, item, opts) });
  wireItemForm(ctx, item, opts);
}

registerRoute({ pattern: "/item/:id", render: renderItem });
registerRoute({ pattern: "/item/:id/edit", render: renderEdit });
