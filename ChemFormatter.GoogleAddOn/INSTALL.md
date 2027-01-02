# Installing the ChemFormatter Google add-on

Copy the code in this archive and paste it into Apps Script. Nothing has to be installed on your computer.

Use the folder for the application:

| Application | Folder |
|---|---|
| Google Docs | `docs` |
| Google Sheets | `sheets` |
| Google Slides | `slides` |

## Install

1. Open the document, spreadsheet, or presentation, and choose **Extensions > Apps Script**.
2. In **Project Settings** (the gear icon), turn on **Show "appsscript.json" manifest file in editor**. This is needed for each script, or `appsscript.json` is not shown.
3. Go back to the **Editor** (the `< >` icon).
4. Open `Code.js.txt` in a text editor, select all, and copy it. In Apps Script, open `Code.gs`, select all, and paste.
5. Replace the contents of `appsscript.json` with those of `appsscript.json.txt` in the same way.
6. Click **+** next to **Files**, choose **HTML**, and enter `sidebar` without the extension. Replace the contents of the new file with those of `sidebar.html.txt`.
7. Save all files.
8. Select the function `checkRuntime` and click **Run**. Google asks for permission the first time. The log shows `OK` if the script works.
9. Reload the document, spreadsheet, or presentation.

The script works only in the file that you added it to. Repeat these steps for each file.

## Use

Select text or cells, and choose a command in the submenu of the **Extensions** menu. **Show sidebar** opens a sidebar with a button for each command and the settings.

For what each command does, see [How to Use](https://github.com/k-ujihara/ChemFormatter#how-to-use). For the differences between Google Docs, Sheets, and Slides, see the [web page](https://k-ujihara.github.io/ChemFormatter/google.html#differences).

## Update

Download the new version, replace the contents of the three files in Apps Script, save them, and reload the document, spreadsheet, or presentation.

## Remove

Delete the contents of `Code.gs`, save, and reload the document, spreadsheet, or presentation.

## License

ChemFormatter is released under the MIT License. See `LICENSE.txt`.
