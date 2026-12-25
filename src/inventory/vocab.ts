/**
 * The vocabularies this app writes.
 *
 * - `iop:Equipment`: the class Maps of Making already defines for "a tool or
 *   machine available at a place" (maps_of_making ontology/iop/iop.ttl), so the
 *   map and its tools recognise these records without a mapping.
 * - schema.org for the fields it already has: an `IndividualProduct` is one
 *   physical thing with a serial number, which is exactly what a record here is.
 * - Dublin Core for when and by whom.
 * - `inv:` only for what neither says (where it sits, its condition, the OKW
 *   process). Terms in it are only ever added, never renamed: documents on
 *   pods carry these IRIs, and other apps add to the same records.
 *
 * Field by field, and how each maps to Open Know-Where (OKW), is in
 * docs/data-model.md.
 */
export const RDF_TYPE = "http://www.w3.org/1999/02/22-rdf-syntax-ns#type";

const ns = (base: string) => (term: string) => base + term;

export const SCHEMA = ns("https://schema.org/");
export const DCT = ns("http://purl.org/dc/terms/");
export const IOP = ns("https://mapsofmaking.org/ns/iop#");
export const XSD = ns("http://www.w3.org/2001/XMLSchema#");

/** The shared equipment type list (mapsofmaking_ontology, standards/lists): same ids as `types.ts`. */
export const EQUIPMENT = ns("https://mapsofmaking.org/ns/equipment#");
/** The record standard a complete machine follows (mapsofmaking_ontology, standards/machine/1). */
export const MACHINE_STANDARD = "https://mapsofmaking.org/ns/standards/machine/1";

/** Not dereferenceable yet; IRIs are only compared. */
export const INV = ns("https://w3id.org/solid-inventory/vocab#");
