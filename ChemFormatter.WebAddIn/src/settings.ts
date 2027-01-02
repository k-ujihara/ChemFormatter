// Settings of the user on this computer. The task pane and the page of the ribbon buttons share them,
// because both are on the same site. Office on the web separates the storage with partitionKey.
const keyOf = (name: string) => `${Office.context.partitionKey ?? ""}ChemFormatter.${name}`;

const SHOW_DIALOG = "showDialog";
const USE_CHARACTERS = "useCharacters";
const USE_SURROGATE_PAIRS = "useSurrogatePairs";
const USE_SANS_SERIF = "useSansSerif";
const USE_MATH_CHARACTERS = "useMathCharacters";
const IGNORE_ISOTOPES = "ignoreIsotopes";

/** The default is false. */
function getFlag(name: string): boolean {
  try {
    return localStorage.getItem(keyOf(name)) === "true";
  } catch {
    return false; // The browser does not allow storage.
  }
}

/** Returns whether the setting was saved. */
function setFlag(name: string, value: boolean): boolean {
  try {
    localStorage.setItem(keyOf(name), String(value));
    return true;
  } catch {
    return false;
  }
}

/** Whether ribbon buttons show messages in a dialog. */
export const getShowDialog = () => getFlag(SHOW_DIALOG);
export const setShowDialog = (value: boolean) => setFlag(SHOW_DIALOG, value);

/** Whether to use Unicode characters instead of formatting for subscripts, superscripts, and small capitals. */
export const getUseCharacters = () => getFlag(USE_CHARACTERS);
export const setUseCharacters = (value: boolean) => setFlag(USE_CHARACTERS, value);

/** Whether to use Unicode characters with two UTF-16 code units: bold and italic characters with Style as char, and superscripts such as q. */
export const getUseSurrogatePairs = () => getFlag(USE_SURROGATE_PAIRS);
export const setUseSurrogatePairs = (value: boolean) => setFlag(USE_SURROGATE_PAIRS, value);

/** Whether Style as char, and Excel, use sans-serif characters for bold and italic. */
export const getUseSansSerif = () => getFlag(USE_SANS_SERIF);
export const setUseSansSerif = (value: boolean) => setFlag(USE_SANS_SERIF, value);

/** Whether to use Unicode characters such as 𝑡 instead of bold and italic formatting in shapes in Excel. Cells always use them. */
export const getUseMathCharacters = () => getFlag(USE_MATH_CHARACTERS);
export const setUseMathCharacters = (value: boolean) => setFlag(USE_MATH_CHARACTERS, value);

/** Whether formulas are read without mass numbers, so that 13CO2 is 13 molecules of CO2. */
export const getIgnoreIsotopes = () => getFlag(IGNORE_ISOTOPES);
export const setIgnoreIsotopes = (value: boolean) => setFlag(IGNORE_ISOTOPES, value);
