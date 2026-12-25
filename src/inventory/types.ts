/**
 * Kinds of equipment, each tied to the Wikipedia page OKW asks for.
 *
 * OKW (Open Know-Where, release 2) names an equipment type and the process it
 * performs by a Wikipedia URL rather than by a vocabulary of its own; Maps of
 * Making's crosswalk (ontology/crosswalks/mom-to-okw.ttl) aligns its activity
 * concepts the same way. So the pod stores the URL, and this list is only the
 * app's way of offering a choice and guessing one from a model name.
 *
 * `words` are matched against what someone pasted or typed, longest first, so
 * "drill press" wins over "drill". English, French and Dutch, as in the
 * crosswalk's altLabels. Adding a type is safe; changing a URL is not
 * (records already carry it).
 */
import { EQUIPMENT } from "./vocab";

export type Kind = "machine" | "tool";

export interface EquipmentType {
  id: string;
  label: string;
  kind: Kind;
  /** OKW "equipment type": a Wikipedia page. */
  url: string;
  /** OKW "manufacturing process": Wikipedia pages. */
  processes: string[];
  words: string[];
}

const W = (page: string) => `https://en.wikipedia.org/wiki/${page}`;

export const TYPES: EquipmentType[] = [
  { id: "fdm-printer", label: "3D printer (filament)", kind: "machine", url: W("3D_printing"), processes: [W("Fused_filament_fabrication")], words: ["3d printer", "3d-printer", "imprimante 3d", "3d-printer", "fdm", "filament", "mk3", "mk4", "ender", "bambu", "prusa", "ultimaker", "x1 carbon", "p1s", "p1p", "a1 mini"] },
  { id: "resin-printer", label: "3D printer (resin)", kind: "machine", url: W("3D_printing"), processes: [W("Stereolithography")], words: ["resin", "résine", "hars", "sla", "msla", "form 3", "form 4", "formlabs", "elegoo mars", "anycubic photon"] },
  { id: "laser-cutter", label: "Laser cutter", kind: "machine", url: W("Laser_cutting"), processes: [W("Laser_cutting")], words: ["laser", "découpe laser", "lasersnijder", "glowforge", "trotec", "epilog", "xtool", "speedy"] },
  { id: "cnc-router", label: "CNC router", kind: "machine", url: W("CNC_router"), processes: [W("Milling_(machining)")], words: ["cnc router", "cnc", "fraiseuse cnc", "cnc-frees", "shapeoko", "x-carve", "shaper origin"] },
  { id: "milling-machine", label: "Milling machine", kind: "machine", url: W("Milling_(machining)"), processes: [W("Milling_(machining)")], words: ["milling machine", "mill", "fraiseuse", "freesmachine"] },
  { id: "lathe", label: "Lathe", kind: "machine", url: W("Lathe"), processes: [W("Turning")], words: ["lathe", "tour à métaux", "tour à bois", "draaibank"] },
  { id: "vinyl-cutter", label: "Vinyl cutter", kind: "machine", url: W("Vinyl_cutter"), processes: [], words: ["vinyl", "vinyle", "cutting plotter", "plotter de découpe", "snijplotter", "cricut", "silhouette cameo", "camm-1"] },
  { id: "embroidery-machine", label: "Embroidery machine", kind: "machine", url: W("Machine_embroidery"), processes: [W("Machine_embroidery")], words: ["embroidery", "brodeuse", "broderie", "borduurmachine"] },
  { id: "sewing-machine", label: "Sewing machine", kind: "machine", url: W("Sewing_machine"), processes: [W("Sewing")], words: ["sewing", "machine à coudre", "naaimachine", "overlock", "serger", "surjeteuse"] },
  { id: "welder", label: "Welder", kind: "machine", url: W("Welding"), processes: [W("Welding")], words: ["welder", "welding", "soudeuse", "poste à souder", "lasapparaat", "mig", "tig"] },
  { id: "vacuum-former", label: "Vacuum former", kind: "machine", url: W("Vacuum_forming"), processes: [W("Vacuum_forming")], words: ["vacuum form", "thermoform", "thermoformeuse", "vacuümvorm", "mayku"] },
  { id: "drill-press", label: "Drill press", kind: "machine", url: W("Drill_press"), processes: [W("Drilling")], words: ["drill press", "pillar drill", "perceuse à colonne", "kolomboor"] },
  { id: "table-saw", label: "Table saw", kind: "machine", url: W("Table_saw"), processes: [], words: ["table saw", "scie sur table", "scie circulaire sur table", "tafelzaag", "sawstop"] },
  { id: "band-saw", label: "Band saw", kind: "machine", url: W("Bandsaw"), processes: [], words: ["band saw", "bandsaw", "scie à ruban", "lintzaag"] },
  { id: "soldering-station", label: "Soldering station", kind: "tool", url: W("Soldering_iron"), processes: [W("Soldering")], words: ["solder", "soudure à l'étain", "fer à souder", "soldeerbout", "weller", "hakko", "pinecil"] },
  { id: "oscilloscope", label: "Oscilloscope", kind: "tool", url: W("Oscilloscope"), processes: [], words: ["oscilloscope", "scope", "rigol"] },
  { id: "drill", label: "Drill / driver", kind: "tool", url: W("Drill"), processes: [W("Drilling")], words: ["drill", "driver", "visseuse", "perceuse", "boormachine", "schroefmachine"] },
  { id: "angle-grinder", label: "Angle grinder", kind: "tool", url: W("Angle_grinder"), processes: [W("Grinding_(abrasive_cutting)")], words: ["angle grinder", "grinder", "meuleuse", "haakse slijper", "slijpschijf"] },
  { id: "jigsaw", label: "Jigsaw", kind: "tool", url: W("Jigsaw_(power_tool)"), processes: [], words: ["jigsaw", "scie sauteuse", "decoupeerzaag"] },
  { id: "sander", label: "Sander", kind: "tool", url: W("Sander"), processes: [], words: ["sander", "ponceuse", "schuurmachine"] },
  { id: "hand-tool", label: "Hand tool", kind: "tool", url: W("Hand_tool"), processes: [], words: ["hand tool", "outil à main", "handgereedschap", "hammer", "marteau", "hamer", "screwdriver", "tournevis", "schroevendraaier", "pliers", "pince", "tang", "wrench", "clé", "sleutel"] },
];

export function typeById(id: string): EquipmentType | undefined {
  return TYPES.find((t) => t.id === id);
}

/** The type's address in the shared equipment list. */
export function typeIri(type: EquipmentType): string {
  return EQUIPMENT(type.id);
}

/**
 * The type of a record. The shared address says it exactly. Without one, the
 * Wikipedia page does, except where two types share a page (both 3D printers
 * do): then the process decides, and if it can't, nothing is guessed. Going
 * by the page alone showed every resin printer as a filament one.
 */
export function typeOf(item: { typeIri?: string; typeUrl: string; processes: string[] }): EquipmentType | undefined {
  const exact = item.typeIri && TYPES.find((t) => typeIri(t) === item.typeIri);
  if (exact) return exact;
  const same = TYPES.filter((t) => t.url === item.typeUrl);
  return same.length > 1 ? same.find((t) => t.processes.some((p) => item.processes.includes(p))) : same[0];
}

/** The type whose longest matching word appears in the text, or undefined. */
export function guessType(text: string): EquipmentType | undefined {
  const hay = ` ${text.toLowerCase().replace(/[-_/]+/g, " ")} `;
  let best: { type: EquipmentType; len: number } | undefined;
  for (const type of TYPES) {
    for (const word of type.words) {
      const w = word.toLowerCase().replace(/[-_/]+/g, " ");
      // Whole words only: "mill" must not match "camm-1" or "millimetre".
      const re = new RegExp(`(^|[^\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^\\p{L}\\p{N}])`, "u");
      if (re.test(hay) && (!best || w.length > best.len)) best = { type, len: w.length };
    }
  }
  return best?.type;
}
