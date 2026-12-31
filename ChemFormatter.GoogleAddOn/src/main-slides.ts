// The functions that Google Slides calls. scripts/build.mjs makes each export a global function.
import { FEATURES } from "../../ChemFormatter.WebAddIn/src/core/features.ts";
import { createAddOn } from "./addon.ts";
import { format } from "./slides.ts";

export { checkRuntime } from "./addon.ts";

const addOn = createAddOn({
  names: ["subDigits", "chemFormula", "ionFormula", "chemName", "citation", "opticalRotation", "styleAsChar"] as const,
  getUi: () => SlidesApp.getUi(),
  run: name => format(FEATURES[name]),
  notify: text => SlidesApp.getUi().alert(text),
  instruction: "instruction",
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
