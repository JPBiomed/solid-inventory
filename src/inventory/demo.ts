/** Invented items for `?demo`. Nothing is read from or written to a pod. */
import { emptyItem, type Item } from "./model";
import type { InventoryStore } from "./store";
import { typeById } from "./types";

export async function seedDemo(store: InventoryStore): Promise<void> {
  const of = (typeId: string, over: Partial<Item>): Item => {
    const t = typeById(typeId)!;
    return { ...emptyItem(t.kind), typeUrl: t.url, processes: t.processes, ...over };
  };
  const items: Item[] = [
    of("fdm-printer", { make: "Prusa Research", model: "Original Prusa MK4", productPage: "https://www.prusa3d.com/product/original-prusa-mk4-2/", location: "Back room", quantity: 2, condition: "Works", source: "lookup" }),
    of("laser-cutter", { name: "The big laser", make: "Trotec", model: "Speedy 400", location: "Laser room", condition: "Lens cleaned weekly", lastMaintained: "2026-11-20" }),
    of("vinyl-cutter", { make: "Roland DG", model: "CAMM-1 GS-24", location: "Back room" }),
    of("sewing-machine", { make: "Bernina", model: "B 335", location: "Textile corner" }),
    of("soldering-station", { make: "Weller", model: "WE 1010", location: "Electronics bench", quantity: 4 }),
    of("drill", { make: "Makita", model: "DHP482", location: "Wood shop", serial: "000123", notes: "Two 3 Ah batteries in the drawer below" }),
    of("hand-tool", { name: "Japanese pull saw", location: "Wood shop" }),
  ];
  let day = 0;
  for (const item of items) await store.saveEach(item, new Date(Date.UTC(2026, 10, 1 + day++)));
}
