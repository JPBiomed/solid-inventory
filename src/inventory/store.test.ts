import { describe, expect, it } from "vitest";
import { emptyItem } from "./model";
import { DemoStore } from "./store";

describe("store", () => {
  it("saves each item in a document of its own, and reads them back", async () => {
    const store = new DemoStore();
    const a = await store.save({ ...emptyItem(), name: "Laser" }, new Date("2026-01-01T00:00:00Z"));
    const b = await store.save({ ...emptyItem("tool"), name: "Drill" }, new Date("2026-02-01T00:00:00Z"));
    expect(a.id).toMatch(/^https:\/\/demo\.invalid\/inventory\/items\/[a-z0-9]+\.ttl#it$/);
    expect(a.id.split("#")[0]).not.toBe(b.id.split("#")[0]);
    const items = await store.load();
    expect(items.map((i) => i.name)).toEqual(["Drill", "Laser"]);
    expect(items[0].creator).toBe("https://demo.invalid/profile/card#me");
  });

  it("edits in place and deletes", async () => {
    const store = new DemoStore();
    const a = await store.save({ ...emptyItem(), name: "Laser" });
    await store.save({ ...a, location: "Back room" });
    expect((await store.load()).map((i) => [i.name, i.location])).toEqual([["Laser", "Back room"]]);
    await store.delete(a);
    expect(await store.load()).toEqual([]);
  });
});
