import { describe, expect, it } from "vitest";
import { guessFromInput, lookup } from "./lookup";

describe("guessFromInput", () => {
  it("reads the maker and model from a product link", () => {
    const p = guessFromInput({ url: "https://www.prusa3d.com/product/original-prusa-mk4-2/" });
    expect(p.make).toBe("Prusa Research");
    expect(p.model).toMatch(/Prusa Mk4/i);
    expect(p.productPage).toBe("https://www.prusa3d.com/product/original-prusa-mk4-2/");
    expect(p.typeUrl).toBe("https://en.wikipedia.org/wiki/3D_printing");
    expect(p.kind).toBe("machine");
  });

  it("splits a typed make and model", () => {
    const p = guessFromInput({ text: "Makita DHP482 drill" });
    expect(p.make).toBe("Makita");
    expect(p.model).toBe("DHP482 drill");
    expect(p.kind).toBe("tool");
  });

  it("prefers the longer match: a drill press is not a hand drill", () => {
    expect(guessFromInput({ text: "old drill press" }).typeUrl).toBe("https://en.wikipedia.org/wiki/Drill_press");
  });

  it("files an iFixit link as a manual, not a product page", () => {
    const p = guessFromInput({ url: "https://www.ifixit.com/Device/Glowforge_Basic" });
    expect(p.manuals).toEqual(["https://www.ifixit.com/Device/Glowforge_Basic"]);
    expect(p.productPage).toBe("");
    expect(p.typeUrl).toBe("https://en.wikipedia.org/wiki/Laser_cutting");
  });

  it("finds the link inside shared text", () => {
    const p = guessFromInput({ text: "Look at this https://www.festool.com/products/sanding/ets-ec-150 cool" });
    expect(p.make).toBe("Festool");
    expect(p.productPage).toBe("https://www.festool.com/products/sanding/ets-ec-150");
  });

  it("does not take part of a word for a type", () => {
    expect(guessFromInput({ text: "Roland CAMM-1 GS-24" }).typeUrl).toBe("https://en.wikipedia.org/wiki/Vinyl_cutter");
    expect(guessFromInput({ text: "Something unknown" }).typeUrl).toBe("");
  });
});

describe("lookup", () => {
  it("is the guess when there is no endpoint", async () => {
    const p = await lookup({ text: "Bosch PBD 40 drill press" }, { endpoint: "" });
    expect(p.from).toBe("guess");
    expect(p.make).toBe("Bosch");
  });

  it("takes the catalogue's answer and fills its gaps from the guess", async () => {
    const fetchImpl = (async () =>
      new Response(JSON.stringify({ from: "catalogue", make: "Prusa Research", model: "Original Prusa MK4", catalogueModel: "https://mapsofmaking.org/equipment-model/prusa-mk4", manuals: ["https://help.prusa3d.com/mk4"] }), { status: 200 })) as typeof fetch;
    const p = await lookup({ url: "https://www.prusa3d.com/product/original-prusa-mk4-2/" }, { endpoint: "https://x.example/api/lookup-equipment", fetchImpl });
    expect(p.from).toBe("catalogue");
    expect(p.model).toBe("Original Prusa MK4");
    expect(p.catalogueModel).toBe("https://mapsofmaking.org/equipment-model/prusa-mk4");
    expect(p.typeUrl).toBe("https://en.wikipedia.org/wiki/3D_printing");
  });

  it("never throws: an unreachable endpoint gives the guess and says so", async () => {
    const fetchImpl = (async () => {
      throw new TypeError("Failed to fetch");
    }) as typeof fetch;
    const p = await lookup({ text: "Glowforge Pro" }, { endpoint: "https://x.example/api", fetchImpl });
    expect(p.from).toBe("guess");
    expect(p.note).toBeTruthy();
    expect(p.make).toBe("Glowforge");
  });
});
