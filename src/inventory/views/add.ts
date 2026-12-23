/**
 * Adding a machine or a tool in one step: paste the maker's link, or type
 * the model, and review what comes back.
 *
 * `#/new` asks for the link or the words. `#/new?url=…&text=…` (from the
 * share menu, or after "Look it up") goes straight to the lookup, then the
 * review form. "Fill it in myself" skips the lookup.
 */
import { emptyItem, type Item } from "../model";
import { lookup, type Proposal } from "../lookup";
import { registerRoute, type Ctx } from "../routes";
import { ICON } from "../icons";
import { renderPending } from "../../ui/patterns";
import { $, esc, itemHref, renderFrame, toast } from "../ui";
import { renderItemForm, savedMessage, wireItemForm } from "./form";

const BANNER: Record<Proposal["from"], string> = {
  catalogue: "Found in the Maps of Making catalogue. Add where it is, and check the rest.",
  page: "Read from the maker's page. Check it, then add where it is.",
  guess: "Filled in from what you gave. Check it and complete what's missing.",
};

function renderAsk(ctx: Ctx): void {
  renderFrame(ctx, {
    title: "Add a machine or tool",
    back: "#/",
    body: `
      <form id="ask" class="stack card-section ask-form">
        <div class="field">
          <label for="ask-input">The maker's page, or the make and model</label>
          <input id="ask-input" name="q" autocomplete="off" autocapitalize="none" placeholder="https://www.prusa3d.com/… or Makita DHP482" required />
        </div>
        <div class="ask-actions">
          <button type="submit">${ICON.search}<span>Look it up</span></button>
          <a class="button-link ghost" href="#/new?manual=1">Fill it in myself</a>
        </div>
        <p class="hint">A link to an iFixit guide or a manual works too. On Android, install the app and share the page to it.</p>
      </form>`,
  });
  const form = $(ctx.app, "#ask") as HTMLFormElement;
  const field = $(form, "#ask-input") as HTMLInputElement;
  field.focus();
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const q = field.value.trim();
    if (!q) return;
    const params = new URLSearchParams(/^https?:\/\/|^www\./i.test(q) ? { url: q } : { text: q });
    ctx.go(`/new?${params}`);
  });
}

function renderReview(ctx: Ctx, item: Item, banner: string): void {
  const opts = {
    banner,
    submitLabel: "Save",
    cancelHref: "#/new",
    onSave: async (next: Item) => {
      const saved = await ctx.store.saveEach(next);
      toast(savedMessage(saved));
      ctx.go(itemHref(saved[0]).slice(1));
    },
  };
  renderFrame(ctx, { title: "Check and save", back: "#/new", body: renderItemForm(ctx, item, opts) });
  wireItemForm(ctx, item, opts);
}

async function renderAdd(ctx: Ctx): Promise<void> {
  const url = ctx.query.get("url") ?? "";
  const text = ctx.query.get("text") ?? "";
  const source = ctx.query.get("source") === "share" ? "share" : "lookup";
  if (ctx.query.has("manual")) return renderReview(ctx, emptyItem(), "");
  if (!url && !text) return renderAsk(ctx);

  renderFrame(ctx, { title: "Looking it up", back: "#/new", body: renderPending("Looking it up…") });
  const p = await lookup({ url, text });
  // The person may have gone elsewhere while the lookup ran.
  if (!location.hash.startsWith("#/new")) return;
  const item: Item = {
    ...emptyItem(p.kind),
    name: p.name,
    make: p.make,
    model: p.model,
    typeUrl: p.typeUrl,
    processes: p.processes,
    productPage: p.productPage,
    manuals: p.manuals,
    catalogueModel: p.catalogueModel,
    source,
  };
  const banner = `<p class="notice lookup-${p.from}">${esc(BANNER[p.from])}${p.note ? ` ${esc(p.note)}` : ""}</p>`;
  renderReview(ctx, item, banner);
}

registerRoute({ pattern: "/new", render: renderAdd });
