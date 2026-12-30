// Settings of the user on this computer. The task pane and the page of the ribbon buttons share them,
// because both are on the same site. Office on the web separates the storage with partitionKey.
const keyOf = (name: string) => `${Office.context.partitionKey ?? ""}ChemFormatter.${name}`;

const SHOW_DIALOG = "showDialog";

/** Whether ribbon buttons show messages in a dialog. The default is false. */
export function getShowDialog(): boolean {
  try {
    return localStorage.getItem(keyOf(SHOW_DIALOG)) === "true";
  } catch {
    return false; // The browser does not allow storage.
  }
}

/** Returns whether the setting was saved. */
export function setShowDialog(value: boolean): boolean {
  try {
    localStorage.setItem(keyOf(SHOW_DIALOG), String(value));
    return true;
  } catch {
    return false;
  }
}
