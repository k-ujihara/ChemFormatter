// Settings of the user on this computer. The task pane and the page of the ribbon buttons share them,
// because both are on the same site. Office on the web separates the storage with partitionKey.
const keyOf = (name: string) => `${Office.context.partitionKey ?? ""}ChemFormatter.${name}`;

const SHOW_DIALOG = "showDialog";
const USE_CHARACTERS = "useCharacters";
const CONVERT_BOLD_ITALIC = "convertBoldItalic";
const USE_SANS_SERIF = "useSansSerif";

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

/** Whether Style as char also converts bold and italic characters. */
export const getConvertBoldItalic = () => getFlag(CONVERT_BOLD_ITALIC);
export const setConvertBoldItalic = (value: boolean) => setFlag(CONVERT_BOLD_ITALIC, value);

/** Whether Style as char uses sans-serif characters for bold and italic. */
export const getUseSansSerif = () => getFlag(USE_SANS_SERIF);
export const setUseSansSerif = (value: boolean) => setFlag(USE_SANS_SERIF, value);
