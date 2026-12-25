# Inventory data model

Everything lives in the signed-in person's pod (for a space, the space's own
account) under `<pod root>/inventory/`:

| Document | Holds |
|---|---|
| `items/<id>.ttl` | one machine or tool, subject `#it` |
| `photos/<id>.jpg` | a photo, linked from its item with `schema:image` |

**One document per item**, on purpose (maps_of_making#112: several apps
complement the same records over time). A maintenance log, a booking app or
the map can each add to an item without rewriting the others' items, and
Backoffice can open one machine to a group without opening the rest.

**Private by default.** The app never sets access. Showing an item, or the
whole `inventory/` folder, to a team or on the map is done in Backoffice.

**Found through the type index.** After a machine is saved, the app adds
`inventory/items/` to the pod's private type index (`src/lib/typeIndex.ts`,
[ADR 013](adr/013-type-index-says-what-is-where.md)): class `iop:Equipment`,
standard `https://mapsofmaking.org/ns/standards/machine/1`.

Prefixes: `iop:` https://mapsofmaking.org/ns/iop#, `schema:` https://schema.org/,
`dct:` http://purl.org/dc/terms/, `inv:` https://w3id.org/solid-inventory/vocab#
(this app's own terms, only for what no standard vocabulary says; only ever
added, never renamed).

## Item

Typed `iop:Equipment` (Maps of Making's class for "a tool or machine
available at a place"), `schema:IndividualProduct` (one physical thing), and
`inv:Machine` or `inv:Tool`.

| Field | Predicate | OKW (release 2) | Notes |
|---|---|---|---|
| name | `schema:name` | | as typed; make + model when none is given |
| make | `schema:manufacturer` | Make | text |
| model | `schema:model` | Model | text |
| type | `schema:category` | Equipment type | a Wikipedia URL, as OKW asks (list in `src/inventory/types.ts`) |
| shared type | `inv:equipmentType` | | the type's address in the [shared list](https://github.com/mapsofmaking/mapsofmaking_ontology/tree/main/standards/lists), `https://mapsofmaking.org/ns/equipment#<id>`, same ids as `types.ts`; filled in on the next save of an older record |
| in use | `inv:lifecycle` | | machines only: `inv:Planned`, `inv:InService`, `inv:Retired`. Whether it works today is Maintenance's record |
| standard | `dct:conformsTo` | | the [machine standard](https://github.com/mapsofmaking/mapsofmaking_ontology/tree/main/standards/machine/1), on a machine that has a type |
| process | `inv:process` | Manufacturing process | Wikipedia URLs |
| maker's page | `schema:url` | | |
| manuals, guides | `inv:manual` | | iFixit, manuals, datasheets |
| photos | `schema:image` | | files in `photos/`, at most 1600 px on the long side, JPEG; the first is the list's thumbnail |
| catalogue entry | `inv:catalogueModel` | | the model in the Maps of Making catalogue, once it exists |
| where it is | `inv:location` | (Location is future work in OKW) | text: a room, a bench |
| serial number | `schema:serialNumber` | Serial number | |
| condition | `inv:condition` | Condition | free text |
| how many | `inv:quantity` (xsd:integer) | Quantity | tools only, above 1. Several machines are saved as one record each; a machine that still carries it is split on its next save |
| last maintained | `inv:lastMaintained` | Last maintained | free text or a date |
| notes | `schema:description` | Additional information | |
| how it got here | `dct:source` | Data collection method | `manual`, `lookup`, `share` |
| when, by whom | `dct:created`, `dct:creator`, `dct:modified` | Record data | created and creator are written once |

**Saving replaces only these predicates** (and swaps `inv:Machine` /
`inv:Tool`). Any other triple on `#it`, including types other apps add, is
kept. Deleting an item deletes its document, other apps' additions with it,
and the photo files it points at in `photos/` (never a picture elsewhere it
links to); the app says so before it deletes. Photos are uploaded only on
Save, and a removed photo's file is deleted only once the item no longer
points at it.

## The model catalogue and the lookup

What the manufacturer says about a model (specs, manual, type, process) is
the same for every copy of it, so it is not asked here: the Maps of Making
backend keeps one shared catalogue of models and answers a lookup from a link
or a make and model (proposed in maps_of_making#112). Until that endpoint
exists, `LOOKUP_ENDPOINT` in `src/config.ts` is empty and the app fills in
what the link or the words say on their own (`src/inventory/lookup.ts`).

Expected answer from the endpoint (every field optional):

```json
{
  "from": "catalogue" | "page",
  "kind": "machine" | "tool",
  "name": "", "make": "", "model": "",
  "typeUrl": "https://en.wikipedia.org/wiki/…",
  "processes": ["https://en.wikipedia.org/wiki/…"],
  "productPage": "https://…",
  "manuals": ["https://…"],
  "catalogueModel": "https://…"
}
```

## Links into the app

Hash routes: `#/`, `#/machines`, `#/tools`, `#/place/<name>`, `#/item/<id>`,
`#/item/<id>/edit`, `#/new`.

`#/new` takes `url` (a maker's page or a manual) or `text` (make and model),
and `source=share`; `#/new?manual=1` opens an empty form. Android's share
menu opens `/share-target?title=&text=&url=`, which `main.ts` turns into
`#/new?url=…&text=…`.
