/** Inventory on a real Solid server: what a person does, and what is in the pod afterwards. */
import { expect, test } from "@playwright/test";
import { podOf, webIdOf } from "./accounts.mjs";
import { addTriple, expectPrivate, listPod, readPod, signIn } from "./pod-helpers.mjs";

const SCHEMA = "https://schema.org/";
const INV = "https://w3id.org/solid-inventory/vocab#";
const DCT = "http://purl.org/dc/terms/";
/** The smallest PNG there is, as a photo. */
const PIXEL = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

const itemPath = async () => {
  const [file, ...others] = await listPod("lab", "inventory/items");
  expect(others).toEqual([]);
  return `inventory/items/${file}`;
};

// Each test goes on from what the one before left in the pod: after a failure the rest is skipped.
test.describe.configure({ mode: "serial" });

test("a machine with a photo is added, and is in the pod as well as on the screen", async ({ page, request }) => {
  await page.goto("/");
  await signIn(page, "lab");
  await page.getByRole("link", { name: "Add the first one" }).click();
  await page.getByRole("link", { name: "Fill it in myself" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Big laser");
  await page.getByLabel("Make", { exact: true }).fill("Trotec");
  await page.getByLabel("Model", { exact: true }).fill("Speedy 400");
  await page.getByLabel("Type", { exact: true }).selectOption({ label: "Laser cutter" });
  await page.getByLabel("Where it is").fill("Laser room");
  await page.locator("#f-photo").setInputFiles({ name: "laser.png", mimeType: "image/png", buffer: PIXEL });
  await expect(page.getByAltText("Photo 1")).toBeVisible();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name: "Big laser", level: 1 })).toBeVisible();

  const path = await itemPath();
  const item = await readPod("lab", path);
  expect(item.values("it", `${SCHEMA}name`)).toEqual(["Big laser"]);
  expect(item.values("it", `${SCHEMA}manufacturer`)).toEqual(["Trotec"]);
  expect(item.values("it", `${INV}location`)).toEqual(["Laser room"]);
  expect(item.values("it", `${DCT}creator`)).toEqual([webIdOf("lab")]);
  const [photo] = await listPod("lab", "inventory/photos");
  expect(item.values("it", `${SCHEMA}image`)).toEqual([`${podOf("lab")}inventory/photos/${photo}`]);
  // The picture itself loads, which takes the session's token.
  await expect.poll(() => page.locator("img[data-photo]").evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);

  // The app never sets access: a new machine and its photo stay closed to everyone else.
  await expectPrivate(request, podOf("lab") + path);
  await expectPrivate(request, `${podOf("lab")}inventory/photos/${photo}`);
});

test("an edit keeps what another app wrote on the machine", async ({ page }) => {
  await page.goto("/");
  await signIn(page, "lab");
  await expect(page.getByRole("link", { name: /Big laser/ })).toBeVisible();
  const path = await itemPath();
  // Another app adds a line of its own while this one is open.
  await addTriple("lab", path, "it", "https://example.org/other-app#bookable", "yes");

  await page.getByRole("link", { name: /Big laser/ }).click();
  await page.getByRole("link", { name: "Edit" }).click();
  await page.getByLabel("Where it is").fill("Wood shop");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name: "Big laser", level: 1 })).toBeVisible();
  await expect(page.getByText("Wood shop").first()).toBeVisible();

  const item = await readPod("lab", path);
  expect(item.values("it", `${INV}location`)).toEqual(["Wood shop"]);
  expect(item.values("it", "https://example.org/other-app#bookable")).toEqual(["yes"]);

  // The session comes back by itself after a reload.
  await page.reload();
  await expect(page.getByRole("heading", { name: "Big laser", level: 1 })).toBeVisible();
});

test("signing in with a WebID works too, and one account never sees another's machines", async ({ page }) => {
  await page.goto("/");
  await signIn(page, "visitor", webIdOf("visitor"));
  await expect(page.getByRole("link", { name: "Add the first one" })).toBeVisible();
  await expect(page.getByText("Big laser")).toHaveCount(0);
});

test("deleting a machine removes its photo too", async ({ page }) => {
  await page.goto("/");
  await signIn(page, "lab");
  await page.getByRole("link", { name: /Big laser/ }).click();
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("link", { name: "Add the first one" })).toBeVisible();
  expect(await listPod("lab", "inventory/items")).toEqual([]);
  await expect.poll(() => listPod("lab", "inventory/photos")).toEqual([]);
});
