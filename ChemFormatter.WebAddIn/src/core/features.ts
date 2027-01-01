import type { Analyzer } from "./commands.ts";
import {
  analyzeChemFormula, analyzeChemName, analyzeIonFormula, analyzeJournalReference,
  analyzeOpticalRotation, analyzeStyleByChar, analyzeSubDigits,
} from "./analyzers.ts";
import { normalize } from "./normalize.ts";

const normalized = (analyze: Analyzer): Analyzer => text => analyze(normalize(text));

/** Takes the text as it is in the document. Keys are the function names in the manifest. */
export const FEATURES = {
  subDigits: normalized(analyzeSubDigits),
  chemFormula: normalized(analyzeChemFormula(false)),
  ionFormula: normalized(analyzeIonFormula(false)),
  chemName: normalized(analyzeChemName),
  citation: normalized(analyzeJournalReference),
  opticalRotation: normalized(analyzeOpticalRotation),
  styleAsChar: analyzeStyleByChar(false),
} satisfies Record<string, Analyzer>;

/** The features for users who write 13CO2 for 13 molecules of CO2. In names, a number before an element is never a number of molecules, so isotopes are still read. */
export const FEATURES_WITHOUT_ISOTOPES: typeof FEATURES = {
  ...FEATURES,
  chemFormula: normalized(analyzeChemFormula(true)),
  ionFormula: normalized(analyzeIonFormula(true)),
};

/** The features, with a conversion between characters and formatting that includes characters with two code units: bold and italic ones, and superscripts such as q. */
export const featuresWithSurrogatePairs = (features: typeof FEATURES, sansSerif = false): typeof FEATURES =>
  ({ ...features, styleAsChar: analyzeStyleByChar(true, sansSerif) });

export type FeatureName = keyof typeof FEATURES;
