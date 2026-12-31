// Settings of the user on this computer. The task pane and the page of the ribbon buttons share them,
// because both are on the same site. Office on the web separates the storage with partitionKey.
const keyOf = (name: string) => `${Office.context.partitionKey ?? ""}ChemFormatter.${name}`;

const SHOW_DIALOG = "showDialog";
const USE_CHARACTERS = "useCharacters";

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
