import { describe, expect, it } from "vitest";
import { captureRoute, shareTargetRoute } from "./capture";

describe("share target", () => {
  it("finds the link Chrome puts in the text", () => {
    const route = captureRoute({ title: "Original Prusa MK4", text: "https://www.prusa3d.com/product/original-prusa-mk4-2/" });
    const q = new URLSearchParams(route.split("?")[1]);
    expect(q.get("url")).toBe("https://www.prusa3d.com/product/original-prusa-mk4-2/");
    expect(q.get("text")).toBe("Original Prusa MK4");
    expect(q.get("source")).toBe("share");
  });

  it("ignores the address sign-in comes back to", () => {
    expect(shareTargetRoute("/", "?code=1&state=2")).toBeNull();
    expect(shareTargetRoute("/share-target", "")).toBeNull();
    expect(shareTargetRoute("/share-target", "?text=Glowforge", "/")).toMatch(/^\/new\?/);
  });

  // GitHub Pages serves the app under /<repo>/: the share menu opens /<repo>/share-target.
  it("follows the base path the app is served under", () => {
    expect(shareTargetRoute("/solid-inventory/share-target", "?text=Glowforge", "/solid-inventory/")).toMatch(/^\/new\?/);
    expect(shareTargetRoute("/share-target", "?text=Glowforge", "/solid-inventory/")).toBeNull();
  });
});
