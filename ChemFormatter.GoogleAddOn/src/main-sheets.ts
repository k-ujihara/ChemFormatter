// The functions that Google Sheets calls. scripts/build.mjs makes each export a global function.
import { createAddOn } from "./addon.ts";
import { format } from "./sheets.ts";

export { checkRuntime, setIgnoreIsotopes, setUseMathCharacters, setUseSansSerif } from "./addon.ts";

// "Style as char" is left out because cells have no subscript or superscript formatting to convert.
const addOn = createAddOn({
  names: ["subDigits", "chemFormula", "ionFormula", "chemName", "citation", "opticalRotation"] as const,
  getUi: () => SpreadsheetApp.getUi(),
  run: (name, features) => format(features[name]),
  notify: text => { SpreadsheetApp.getActiveSpreadsheet().toast(text, "ChemFormatter"); },
  instruction: "instructionCells",
  canFormatScripts: false,
});

export const { onOpen, showSidebar, runFromSidebar } = addOn;
export const onInstall = onOpen;

export const subDigits = () => addOn.runFromMenu("subDigits");
export const chemFormula = () => addOn.runFromMenu("chemFormula");
export const ionFormula = () => addOn.runFromMenu("ionFormula");
export const chemName = () => addOn.runFromMenu("chemName");
export const citation = () => addOn.runFromMenu("citation");
export const opticalRotation = () => addOn.runFromMenu("opticalRotation");
