// The functions that Google Docs calls. scripts/build.mjs makes each export a global function.
import { NMR_FORMATS, nmrFormatFromLabel } from "../../ChemFormatter.WebAddIn/src/core/nmr.ts";
import type { NmrFormat } from "../../ChemFormatter.WebAddIn/src/core/nmr.ts";
import { createAddOn, texts } from "./addon.ts";
import { format } from "./docs.ts";
import { formatNmr } from "./nmr.ts";

export { checkRuntime, setIgnoreIsotopes, setUseSurrogatePairs, setUseCharacters, setUseMathCharacters, setUseSansSerif } from "./addon.ts";

/** The same name and values as in the Word add-ins. */
const NMR_FORMAT_PROPERTY = "NMR Format";

const addOn = createAddOn({
  names: ["subDigits", "chemFormula", "ionFormula", "chemName", "citation", "opticalRotation", "styleAsChar", "nmr"] as const,
  getUi: () => DocumentApp.getUi(),
  run: (name, features) => name === "nmr" ? formatNmr(getNmrFormat()) : format(features[name]),
  notify: text => DocumentApp.getUi().alert(text),
  instruction: "instruction",
  canFormatScripts: true,
  extendMenu(menu) {
    // The current format is not shown here, because properties cannot be read before the user has allowed access.
    const formats = DocumentApp.getUi().createMenu(texts().nmrFormat);
    for (const [name, { label }] of Object.entries(NMR_FORMATS))
      formats.addItem(label, `nmrFormat${name}`);
    menu.addSubMenu(formats);
  },
  nmrFormats: () => ({ labels: Object.values(NMR_FORMATS).map(({ label }) => label), current: getNmrFormat().label }),
});

export const { onOpen, showSidebar, runFromSidebar } = addOn;
export const onInstall = onOpen;

export const subDigits = () => addOn.runFromMenu("subDigits");
export const chemFormula = () => addOn.runFromMenu("chemFormula");
export const ionFormula = () => addOn.runFromMenu("ionFormula");
export const chemName = () => addOn.runFromMenu("chemName");
export const citation = () => addOn.runFromMenu("citation");
export const opticalRotation = () => addOn.runFromMenu("opticalRotation");
export const styleAsChar = () => addOn.runFromMenu("styleAsChar");
export const nmr = () => addOn.runFromMenu("nmr");

export const nmrFormatIPJC = () => setNmrFormat(NMR_FORMATS.IPJC.label);
export const nmrFormatPJIC = () => setNmrFormat(NMR_FORMATS.PJIC.label);
export const nmrFormatPlainIPJC = () => setNmrFormat(NMR_FORMATS.PlainIPJC.label);
export const nmrFormatPlainPJIC = () => setNmrFormat(NMR_FORMATS.PlainPJIC.label);

/** Saves the format in the document. */
export function setNmrFormat(label: string): void {
  PropertiesService.getDocumentProperties().setProperty(NMR_FORMAT_PROPERTY, nmrFormatFromLabel(label).label);
}

const getNmrFormat = (): NmrFormat =>
  nmrFormatFromLabel(PropertiesService.getDocumentProperties().getProperty(NMR_FORMAT_PROPERTY) ?? undefined);
