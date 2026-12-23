import { describe, expect, it } from "vitest";
import { addStringNoLocale, addUrl, createThing, getStringNoLocale, getUrlAll } from "@inrupt/solid-client";
import { applyItem, cleanUrl, emptyItem, matchesQuery, ownName, placeCounts, splitMachine, thingToItem } from "./model";
import { typeById, typeOf } from "./types";
import { DCT, EQUIPMENT, INV, IOP, MACHINE_STANDARD, RDF_TYPE, SCHEMA } from "./vocab";

const id = "https://pod.example/inventory/items/abc.ttl#it";
const now = new Date("2026-12-01T12:00:00Z");

describe("item ↔ RDF", () => {
  it("round-trips every field", () => {
    const item = {
      ...emptyItem("tool"), id, name: "Bench drill", make: "Bosch", model: "PBD 40", typeUrl: "https://en.wikipedia.org/wiki/Drill_press", typeIri: EQUIPMENT("drill-press"),
      processes: ["https://en.wikipedia.org/wiki/Drilling"], productPage: "https://www.bosch-diy.com/pbd-40", manuals: ["https://www.ifixit.com/Device/X"],
      location: "Wood shop", serial: "SN1", condition: "works", quantity: 2, lastMaintained: "2026-10-01", notes: "Chuck key on the wall", source: "lookup",
    };
    const back = thingToItem(applyItem(null, item, { now, creator: "https://me.example/#me" }));
    expect(back).toMatchObject({ ...item, creator: "https://me.example/#me" });
    expect(back.created?.toISOString()).toBe(now.toISOString());
  });

  // The brief: several apps complement the same record. An edit here must not
  // erase what another app wrote, including a type it added.
  it("keeps what other apps wrote on the item", () => {
    let t = createThing({ url: id });
    t = addUrl(t, RDF_TYPE, "https://example.org/booking#Bookable");
    t = addStringNoLocale(t, "https://example.org/maintenance#interval", "monthly");
    t = addStringNoLocale(t, SCHEMA("name"), "Old name");
    const saved = applyItem(t, { ...emptyItem(), id, name: "New name" }, { now });
    expect(getStringNoLocale(saved, "https://example.org/maintenance#interval")).toBe("monthly");
    expect(getStringNoLocale(saved, SCHEMA("name"))).toBe("New name");
    expect(getUrlAll(saved, RDF_TYPE)).toEqual(expect.arrayContaining(["https://example.org/booking#Bookable", IOP("Equipment"), INV("Machine")]));
  });

  it("switches machine to tool without keeping both", () => {
    const machine = applyItem(null, { ...emptyItem("machine"), id, name: "x" }, { now });
    const tool = applyItem(machine, { ...emptyItem("tool"), id, name: "x" }, { now });
    expect(getUrlAll(tool, RDF_TYPE)).not.toContain(INV("Machine"));
    expect(thingToItem(tool).kind).toBe("tool");
  });

  it("keeps the first created date and creator across saves", () => {
    const first = applyItem(null, { ...emptyItem(), id, name: "x" }, { now, creator: "https://a.example/#me" });
    const later = applyItem(first, { ...emptyItem(), id, name: "y" }, { now: new Date("2027-01-01T00:00:00Z"), creator: "https://b.example/#me" });
    const item = thingToItem(later);
    expect(item.created?.toISOString()).toBe(now.toISOString());
    expect(item.creator).toBe("https://a.example/#me");
    expect(item.modified?.toISOString()).toBe("2027-01-01T00:00:00.000Z");
  });

  it("names an item from make and model when it has no name", () => {
    const t = applyItem(null, { ...emptyItem(), id, make: "Prusa Research", model: "MK4" }, { now });
    expect(getStringNoLocale(t, SCHEMA("name"))).toBe("Prusa Research MK4");
  });
});

describe("the machine standard", () => {
  const laser = { ...emptyItem(), id, name: "Laser", typeUrl: typeById("laser-cutter")!.url };

  it("gives a machine its shared type and lifecycle, also one saved before they existed", () => {
    const t = applyItem(null, laser, { now });
    expect(getUrlAll(t, INV("equipmentType"))).toEqual([EQUIPMENT("laser-cutter")]);
    expect(getUrlAll(t, INV("lifecycle"))).toEqual([INV("InService")]);
    expect(getUrlAll(t, DCT("conformsTo"))).toEqual([MACHINE_STANDARD]);
    expect(thingToItem(applyItem(t, { ...laser, lifecycle: "retired" }, { now })).lifecycle).toBe("retired");
  });

  it("does not claim the standard when it is not followed", () => {
    const followed = applyItem(null, laser, { now });
    for (const item of [{ ...laser, typeUrl: "" }, { ...laser, quantity: 2 }, { ...laser, kind: "tool" as const }]) {
      expect(getUrlAll(applyItem(followed, item, { now }), DCT("conformsTo"))).toEqual([]);
    }
  });

  // Both 3D printers have the same Wikipedia page.
  it("tells a resin printer from a filament one", () => {
    const resin = typeById("resin-printer")!;
    const back = thingToItem(applyItem(null, { ...emptyItem(), id, name: "Form 4", typeUrl: resin.url, processes: resin.processes }, { now }));
    expect(typeOf(back)?.id).toBe("resin-printer");
    expect(typeOf({ typeUrl: resin.url, processes: [] })).toBeUndefined();
  });

  it("keeps a type from the shared list this app does not know", () => {
    const t = applyItem(null, { ...emptyItem(), id, name: "Kiln", typeIri: EQUIPMENT("kiln") }, { now });
    expect(thingToItem(t).typeIri).toBe(EQUIPMENT("kiln"));
  });
});

describe("splitMachine", () => {
  it("makes one record per machine, without sharing photos or serial numbers", () => {
    const all = splitMachine({ ...emptyItem(), id, make: "Prusa", model: "MK4", quantity: 3, serial: "S1", photos: ["https://pod.example/p.jpg"] });
    expect(all.map((i) => [i.id, i.name, i.quantity, i.serial, i.photos.length])).toEqual([[id, "", 1, "S1", 1], ["", "Prusa MK4 (2)", 1, "", 0], ["", "Prusa MK4 (3)", 1, "", 0]]);
  });
  it("leaves a set of tools together", () => {
    expect(splitMachine({ ...emptyItem("tool"), quantity: 4 })).toHaveLength(1);
  });
});

describe("cleanUrl", () => {
  it("adds https to a bare address and refuses other schemes", () => {
    expect(cleanUrl("prusa3d.com/product/x")).toBe("https://prusa3d.com/product/x");
    expect(cleanUrl("javascript:alert(1)")).toBe("");
    expect(cleanUrl("  ")).toBe("");
  });
});

describe("search and places", () => {
  const items = [
    { ...emptyItem(), name: "Laser", location: "Back room" },
    { ...emptyItem(), name: "Printer", make: "Prusa", location: "Back room" },
    { ...emptyItem(), name: "Drill", location: "Wood shop" },
  ];
  it("finds by make and place", () => {
    expect(items.filter((i) => matchesQuery(i, "prusa")).map((i) => i.name)).toEqual(["Printer"]);
    expect(items.filter((i) => matchesQuery(i, "wood")).map((i) => i.name)).toEqual(["Drill"]);
  });
  it("counts places", () => {
    expect(placeCounts(items)).toEqual([["Back room", 2], ["Wood shop", 1]]);
  });
});

describe("ownName", () => {
  // Saving writes make + model as schema:name for other readers; reading it
  // back as the person's own name would freeze it when the model changes.
  it("does not take the composed name for a chosen one", () => {
    const t = applyItem(null, { ...emptyItem(), id, make: "Prusa Research", model: "MK4" }, { now });
    expect(ownName(thingToItem(t))).toBe("");
    expect(ownName({ ...emptyItem(), name: "The big one", make: "Prusa Research", model: "MK4" })).toBe("The big one");
  });
});
