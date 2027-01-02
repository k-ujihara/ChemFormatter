// The functions that Google Slides calls. scripts/build.mjs makes each export a global function.
import { createAddOn } from "./addon.ts";
import { format } from "./slides.ts";

export { checkRuntime, setIgnoreIsotopes, setUseSurrogatePairs, setUseCharacters, setUseMathCharacters, setUseSansSerif } from "./addon.ts";

const addOn = createAddOn({
  names: ["subDigits", "chemFormula", "ionFormula", "chemName", "citation", "opticalRotation", "styleAsChar"] as const,
  getUi: () => SlidesApp.getUi(),
  run: (name, features) => format(features[name]),
  notify: text => SlidesApp.getUi().alert(text),
  instruction: "instruction",
  canFormatScripts: true,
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
