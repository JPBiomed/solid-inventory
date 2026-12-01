/**
 * The inventory: everything, the machines, the tools, or what is in one
 * place. Sorted by name; search filters as you type.
 */
import { displayName, matchesQuery, type Item } from "../model";
import { registerRoute, type Ctx } from "../routes";
import { ICON } from "../icons";
import { $, esc, itemHref, itemSubline, kindIcon, renderFrame } from "../ui";

function row(item: Item): string {
  return `
    <li class="item-row">
      <a class="item-link" href="${esc(itemHref(item))}">
        <span class="item-icon">${item.photos.length ? `<img data-thumb="${esc(item.photos[0])}" alt="" />` : kindIcon(item)}</span>
        <span class="item-text">
          <span class="item-name">${esc(displayName(item))}${item.quantity > 1 ? ` <span class="item-qty">×${item.quantity}</span>` : ""}</span>
          <span class="item-sub">${esc(itemSubline(item))}</span>
        </span>
        <span class="item-place">${item.location ? `${ICON.place}<span>${esc(item.location)}</span>` : ""}</span>
      </a>
    </li>`;
}

function rows(ctx: Ctx, items: Item[]): string {
  const q = ctx.query.get("q") ?? "";
  const shown = items.filter((i) => matchesQuery(i, q)).sort((a, b) => displayName(a).localeCompare(displayName(b)));
  if (shown.length === 0) return `<p class="hint">Nothing matches “${esc(q)}”.</p>`;
  return `<h2 class="list-heading">${q ? `Results (${shown.length})` : `${shown.length} ${shown.length === 1 ? "item" : "items"}`}</h2>
    <ul class="items">${shown.map(row).join("")}</ul>`;
}

function empty(ctx: Ctx, filtered: boolean): string {
  if (filtered || ctx.items.length > 0) return `<p class="lead">Nothing here yet.</p><p><a class="button-link" href="#/new">${ICON.plus}<span>Add one</span></a></p>`;
  return `
    <div class="empty-state stack">
      <h2>What's in your workshop?</h2>
      <p class="lead">Paste the maker's page of a machine or tool, or type its make and model. The rest is filled in for you, and kept in your own pod.</p>
      <p><a class="button-link" href="#/new">${ICON.plus}<span>Add the first one</span></a></p>
    </div>`;
}

/** Fills in the thumbnails once each photo has arrived; the row shows the kind's icon colour meanwhile. */
function loadThumbs(ctx: Ctx): void {
  ctx.app.querySelectorAll<HTMLImageElement>("img[data-thumb]").forEach((img) => {
    void ctx.store.photoSrc(img.dataset.thumb!).then((src) => {
      if (img.isConnected) img.src = src;
    });
  });
}

function renderList(ctx: Ctx, opts: { title: string; section: string; filter: (i: Item) => boolean }): void {
  const items = ctx.items.filter(opts.filter);
  const filtered = opts.section !== "all";
  renderFrame(ctx, {
    title: opts.title,
    section: opts.section,
    titleHidden: !filtered,
    fab: true,
    body: `<div id="rows">${items.length ? rows(ctx, items) : empty(ctx, filtered)}</div>`,
  });
  // Typing in the search box re-renders the rows only, keeping the focus where it is.
  ctx.app.querySelector("#top-search")?.addEventListener("inventory-search", () => {
    if (items.length) $(ctx.app, "#rows").innerHTML = rows(ctx, items);
    loadThumbs(ctx);
  });
  loadThumbs(ctx);
}

registerRoute({ pattern: "/", render: (ctx) => renderList(ctx, { title: "Inventory", section: "all", filter: () => true }) });
registerRoute({ pattern: "/machines", render: (ctx) => renderList(ctx, { title: "Machines", section: "machines", filter: (i) => i.kind === "machine" }) });
registerRoute({ pattern: "/tools", render: (ctx) => renderList(ctx, { title: "Tools", section: "tools", filter: (i) => i.kind === "tool" }) });
registerRoute({
  pattern: "/place/:name",
  render: (ctx) => renderList(ctx, { title: ctx.params.name, section: `place:${ctx.params.name}`, filter: (i) => i.location === ctx.params.name }),
});
