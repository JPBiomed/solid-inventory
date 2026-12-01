/**
 * The frame every screen sits in, and the small pieces screens share.
 *
 * The same frame as Contacts, so the two apps feel like one family: a search
 * bar on top, a side menu (everything, machines, tools, then each place) that
 * becomes a drawer on a phone, and a round "+" in reach of the thumb, because
 * adding is what this app is mostly for.
 */
import { focusView } from "../ui/a11y";
import { esc, toast } from "../ui/patterns";
import { renderThemeButton } from "../ui/theme";
import { APP_NAME } from "../config";
import { ICON } from "./icons";
import { displayName, makeModel, ownName, placeCounts, type Item } from "./model";
import { shortId, type Ctx } from "./routes";
import { typeByUrl } from "./types";

export { esc, toast };

export function $(root: ParentNode, selector: string): HTMLElement {
  const el = root.querySelector<HTMLElement>(selector);
  if (!el) throw new Error(`Missing ${selector}`);
  return el;
}

export function itemHref(item: Item): string {
  return `#/item/${encodeURIComponent(shortId(item.id))}`;
}

export function byShortId(items: Item[], id: string): Item | undefined {
  return items.find((i) => shortId(i.id) === id);
}

export function kindIcon(item: Item): string {
  return item.kind === "tool" ? ICON.tool : ICON.machine;
}

/** "Prusa Research · 3D printer (filament)": what it is, in a line. */
export function itemSubline(item: Item): string {
  const what = typeByUrl(item.typeUrl)?.label ?? "";
  const by = ownName(item) ? makeModel(item) : "";
  return [by, what].filter(Boolean).join(" · ");
}

export { displayName };

function navItem(href: string, icon: string, label: string, current: boolean, count?: number): string {
  return `<a class="side-item${current ? " is-side-current" : ""}" href="${esc(href)}"${current ? ' aria-current="page"' : ""}>
    ${icon}<span class="side-label">${esc(label)}</span>${count ? `<span class="side-count">${count}</span>` : ""}</a>`;
}

/**
 * Renders a screen in the app's frame. `section` marks the side-menu entry
 * that is current; `fab` shows the round "+".
 */
export function renderFrame(
  ctx: Ctx,
  opts: { title: string; body: string; section?: string; fab?: boolean; titleHidden?: boolean; actions?: string; back?: string }
): void {
  const items = ctx.items;
  const places = placeCounts(items);
  const q = ctx.query.get("q") ?? "";
  const s = opts.section ?? "";
  ctx.app.innerHTML = `
    <div class="inv-shell">
      <header class="top-bar">
        <button type="button" class="ghost icon-button" id="menu-toggle" aria-label="Menu" aria-expanded="false" aria-controls="side">${ICON.menu}</button>
        <a class="brand" href="#/">${ICON.box}<span>${esc(APP_NAME)}</span></a>
        <form class="top-search" role="search" id="top-search">
          ${ICON.search}
          <input type="search" name="q" value="${esc(q)}" placeholder="Search machines and tools" aria-label="Search machines and tools" autocomplete="off" />
        </form>
        ${renderThemeButton()}
      </header>
      <nav class="side" id="side" aria-label="Sections">
        <a class="create-button" href="#/new">${ICON.plus}<span>Add</span></a>
        ${navItem("#/", ICON.box, "Everything", s === "all", items.length)}
        ${navItem("#/machines", ICON.machine, "Machines", s === "machines", items.filter((i) => i.kind === "machine").length)}
        ${navItem("#/tools", ICON.tool, "Tools", s === "tools", items.filter((i) => i.kind === "tool").length)}
        ${places.length ? `<div class="side-heading"><span>Places</span></div>` : ""}
        ${places.map(([p, n]) => navItem(`#/place/${encodeURIComponent(p)}`, ICON.place, p, s === `place:${p}`, n)).join("")}
      </nav>
      <div class="side-scrim" id="side-scrim" hidden></div>
      <main class="inv-main stack">
        <div class="title-row">
          ${opts.back ? `<a class="ghost icon-button back-link" href="${esc(opts.back)}" aria-label="Back">${ICON.back}</a>` : ""}
          <h1 data-view-title tabindex="-1"${opts.titleHidden ? ' class="visually-hidden"' : ""}>${esc(opts.title)}</h1>
          ${opts.titleHidden ? `<span class="title-spacer"></span>` : ""}
          ${opts.actions ? `<div class="title-actions">${opts.actions}</div>` : ""}
        </div>
        ${opts.body}
      </main>
      ${opts.fab ? `<a class="fab" href="#/new" aria-label="Add a machine or tool">${ICON.plus}</a>` : ""}
    </div>`;
  wireFrame(ctx);
  focusView(ctx.app);
  // Arriving from a search typed on another screen: keep typing where you were.
  if (ctx.query.get("q")) {
    const input = ctx.app.querySelector<HTMLInputElement>("#top-search input");
    input?.focus();
    input?.setSelectionRange(input.value.length, input.value.length);
  }
}

function wireFrame(ctx: Ctx): void {
  const app = ctx.app;
  const side = $(app, "#side");
  const scrim = $(app, "#side-scrim");
  const toggle = $(app, "#menu-toggle");
  const setOpen = (open: boolean) => {
    side.classList.toggle("is-side-open", open);
    scrim.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
  };
  toggle.addEventListener("click", () => setOpen(!side.classList.contains("is-side-open")));
  scrim.addEventListener("click", () => setOpen(false));

  const search = $(app, "#top-search") as HTMLFormElement;
  const input = search.querySelector("input")!;
  search.addEventListener("submit", (e) => {
    e.preventDefault();
    input.blur();
  });
  input.addEventListener("input", () => {
    const q = input.value.trim();
    // Search always lists everything; replaceState so typing doesn't fill the history.
    const target = `#/${q ? `?q=${encodeURIComponent(q)}` : ""}`;
    if (!location.hash.startsWith("#/?") && location.hash !== "#/" && location.hash !== "") {
      location.hash = target.slice(1);
      return;
    }
    history.replaceState(null, "", target);
    ctx.query = new URLSearchParams(q ? `q=${q}` : "");
    search.dispatchEvent(new CustomEvent("inventory-search"));
  });
}

/** Runs a save, keeps the button busy meanwhile, reports failure in a toast. */
export async function busy(button: HTMLButtonElement | null, work: () => Promise<void>): Promise<void> {
  const label = button?.innerHTML;
  if (button) {
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
  }
  try {
    await work();
  } catch (err) {
    console.error(err);
    toast(err instanceof Error ? err.message : String(err), { durationMs: 10000 });
  } finally {
    if (button && button.isConnected) {
      button.disabled = false;
      button.removeAttribute("aria-busy");
      if (label !== undefined) button.innerHTML = label;
    }
  }
}
