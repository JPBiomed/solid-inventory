/**
 * The review form: what a lookup proposed, or an item being edited.
 *
 * Minimal by design (maps_of_making#112: "the information asked should be
 * minimal"): kind, name, make and model, type and where it is are open; the
 * rest is one tap away. Everything the maker's page knows should already be
 * filled in, so most people only type where the thing sits.
 */
import { cleanUrl, displayName, makeModel, ownName, placeCounts, type Item } from "../model";
import type { Ctx } from "../routes";
import { TYPES, typeById, typeByUrl } from "../types";
import { ICON } from "../icons";
import { $, busy, esc } from "../ui";

export interface FormOpts {
  /** Shown above the form: where the proposal came from. */
  banner?: string;
  submitLabel: string;
  cancelHref: string;
  onSave(item: Item): Promise<void>;
}

const input = (label: string, name: string, value: string, extra = "") => `
  <div class="field"><label for="f-${name}">${esc(label)}</label><input id="f-${name}" name="${name}" value="${esc(value)}" ${extra} /></div>`;

function typeOptions(current: string): string {
  const known = typeByUrl(current);
  const group = (kind: "machine" | "tool", label: string) =>
    `<optgroup label="${label}">${TYPES.filter((t) => t.kind === kind)
      .map((t) => `<option value="${t.id}"${known?.id === t.id ? " selected" : ""}>${esc(t.label)}</option>`)
      .join("")}</optgroup>`;
  // A type another app wrote that this list doesn't know is kept as it is.
  const foreign = current && !known ? `<option value="url:${esc(current)}" selected>${esc(current)}</option>` : "";
  return `<option value=""${current ? "" : " selected"}>Not sure</option>${foreign}${group("machine", "Machines")}${group("tool", "Tools")}`;
}

export function renderItemForm(ctx: Ctx, item: Item, opts: FormOpts): string {
  const places = placeCounts(ctx.items).map(([p]) => p);
  const more = Boolean(item.serial || item.condition || item.quantity > 1 || item.lastMaintained || item.notes);
  return `
    ${opts.banner ?? ""}
    <form id="item-form" class="stack item-form" novalidate>
      <fieldset class="kind-pick">
        <legend class="group-label">This is a</legend>
        <label class="check-row"><input type="radio" name="kind" value="machine"${item.kind === "machine" ? " checked" : ""} /> ${ICON.machine} Machine</label>
        <label class="check-row"><input type="radio" name="kind" value="tool"${item.kind === "tool" ? " checked" : ""} /> ${ICON.tool} Tool</label>
      </fieldset>
      ${input("Name", "name", ownName(item), `placeholder="${esc(makeModel(item) || "What you call it")}"`)}
      <div class="field-pair">
        ${input("Make", "make", item.make, 'placeholder="Prusa Research"')}
        ${input("Model", "model", item.model, 'placeholder="MK4"')}
      </div>
      <div class="field"><label for="f-type">Type</label><select id="f-type" name="type">${typeOptions(item.typeUrl)}</select></div>
      ${input("Where it is", "location", item.location, 'list="places" placeholder="Wood shop, back room, shelf 3…"')}
      <datalist id="places">${places.map((p) => `<option value="${esc(p)}"></option>`).join("")}</datalist>

      <details class="more-details"${more ? " open" : ""}>
        <summary>More details</summary>
        <div class="stack">
          <div class="field-pair">
            ${input("Serial number", "serial", item.serial)}
            ${input("How many", "quantity", String(item.quantity || 1), 'type="number" min="1" step="1" inputmode="numeric"')}
          </div>
          ${input("Condition", "condition", item.condition, 'list="conditions" placeholder="Works, needs a new belt…"')}
          <datalist id="conditions"><option value="Works"></option><option value="Needs repair"></option><option value="Out of order"></option></datalist>
          ${input("Last maintained", "lastMaintained", item.lastMaintained, 'placeholder="2026-11-20"')}
          <div class="field"><label for="f-notes">Notes</label><textarea id="f-notes" name="notes" rows="3">${esc(item.notes)}</textarea></div>
        </div>
      </details>

      <details class="more-details"${item.productPage || item.manuals.length ? " open" : ""}>
        <summary>Links</summary>
        <div class="stack">
          ${input("Maker's page", "productPage", item.productPage, 'type="url" inputmode="url" placeholder="https://"')}
          <div class="field"><label for="f-manuals">Manuals and repair guides</label>
            <textarea id="f-manuals" name="manuals" rows="2" placeholder="One link per line: the manual, an iFixit guide…">${esc(item.manuals.join("\n"))}</textarea></div>
        </div>
      </details>

      <p class="hint">${ICON.lock} Saved privately in your pod. To show it to a team or on the map, open it in Backoffice.</p>
      <div class="form-save">
        <a class="button-link ghost" href="${esc(opts.cancelHref)}">Cancel</a>
        <button type="submit" id="save">${esc(opts.submitLabel)}</button>
      </div>
    </form>`;
}

export function wireItemForm(ctx: Ctx, item: Item, opts: FormOpts): void {
  const form = $(ctx.app, "#item-form") as HTMLFormElement;
  const typeSelect = $(form, "#f-type") as HTMLSelectElement;
  const initialType = typeSelect.value;
  // Picking a type also says machine or tool, unless the person already chose.
  let kindTouched = false;
  form.querySelectorAll<HTMLInputElement>('input[name="kind"]').forEach((r) => r.addEventListener("change", () => (kindTouched = true)));
  typeSelect.addEventListener("change", () => {
    const t = typeById(typeSelect.value);
    if (t && !kindTouched) (form.querySelector<HTMLInputElement>(`input[name="kind"][value="${t.kind}"]`)!).checked = true;
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = new FormData(form);
    const get = (k: string) => String(f.get(k) ?? "").trim();
    const typeValue = get("type");
    const type = typeById(typeValue);
    const typeUrl = typeValue.startsWith("url:") ? typeValue.slice(4) : type?.url ?? "";
    const next: Item = {
      ...item,
      kind: get("kind") === "tool" ? "tool" : "machine",
      name: get("name"),
      make: get("make"),
      model: get("model"),
      typeUrl,
      // The processes a lookup found are kept while the type is unchanged; a new type brings its own.
      processes: typeValue === initialType ? item.processes : type?.processes ?? [],
      location: get("location"),
      serial: get("serial"),
      quantity: Math.max(1, Math.floor(Number(get("quantity")) || 1)),
      condition: get("condition"),
      lastMaintained: get("lastMaintained"),
      notes: get("notes"),
      productPage: cleanUrl(get("productPage")),
      manuals: get("manuals").split(/\s+/).map(cleanUrl).filter(Boolean),
    };
    if (!next.name && !next.make && !next.model) {
      const name = $(form, "#f-name") as HTMLInputElement;
      name.setCustomValidity("Give it a name, or a make and model.");
      name.reportValidity();
      name.addEventListener("input", () => name.setCustomValidity(""), { once: true });
      return;
    }
    void busy(form.querySelector<HTMLButtonElement>("#save"), () => opts.onSave(next));
  });
}

export function savedMessage(item: Item): string {
  return `${displayName(item)} saved.`;
}
