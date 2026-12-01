# Inventory

The machines and tools of a workshop, fablab or makerspace, documented in its
own Solid pod. One purpose: know what you have, with as little typing as
possible. What you do with it (booking, loans, maintenance) belongs to other
apps, which read and add to the same records.

Brief: [maps_of_making#112](https://github.com/mapsofmaking/maps_of_making/issues/112).
Records follow [Open Know-Where](https://standards.internetofproduction.org/pub/okw/release/2)
(OKW) fields and Maps of Making's `iop:Equipment`. Pod layout in
[docs/data-model.md](docs/data-model.md).

Built from [solid-kit](https://github.com/nicolasdb/solid-kit), via the
Contacts app. The kit's own guidance is in CLAUDE.md and docs/.

## What it does

- **Add in one step**: paste the maker's page (or an iFixit guide, a manual)
  or type the make and model. The app proposes the make, model, type and
  links; you add where it is and save.
- **Review before saving**, always. Name, make and model, type and place are
  open; serial number, condition, quantity, last maintenance and notes are
  one tap away.
- **Photos**: take them with the phone's camera or pick them from the
  gallery. They are shrunk to 1600 px before upload and kept in your pod.
- **Machines and tools**, each a document of its own in your pod.
- **Browse** everything, machines, tools, or one place; search as you type.
- **Share to it** from Android: install it from Chrome, then share a page to it.
- **Private by default**: opening items to a team or the map is done in Backoffice.
- **`?demo`**: the whole app on sample data, nothing read from or written to a pod.

## Not yet

- The lookup itself: until Maps of Making ships its endpoint and catalogue,
  the app only reads what the link or the words say (maker from the address,
  model from the page path, type from known words).
- Reading a photo (a nameplate) to fill in the make and model.
- Showing the inventory on the map.

## Run

```bash
npm install
npm run dev      # http://localhost:5173/?demo for sample data
npm run verify   # typecheck + tests + audit
npm run build && npx wrangler deploy   # one Cloudflare Worker, static only
```

### GitHub Pages

Every push to `main` is built and published at
`https://<owner>.github.io/solid-inventory/` by
`.github/workflows/pages.yml` (after `npm run verify` passes). Once per
repository, turn it on in Settings → Pages → Source: **GitHub Actions**.
Sign-in needs nothing more: the app registers with the pod provider from
whatever address it is opened at.
