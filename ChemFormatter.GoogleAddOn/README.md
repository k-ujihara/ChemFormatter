# ChemFormatter Google add-on

English | [日本語](README.ja.md)

ChemFormatter for Google Docs, Google Sheets, and Google Slides, built with Google Apps Script. It uses the same analysis code as the [web add-in](../ChemFormatter.WebAddIn/README.md). For what each application supports, see [Google Docs](#google-docs), [Google Sheets](#google-sheets), and [Google Slides](#google-slides).

> [!NOTE]
> The automated tests use simulated Google objects. The scripts also work in the actual Google Docs, Google Sheets, and Google Slides, but check changes there too.

## Install

Nothing has to be installed on your computer. Download `ChemFormatter-GoogleAddOn-<version>.zip` from [Releases](https://github.com/k-ujihara/ChemFormatter/releases) and extract it. It has a folder for each application: `docs`, `sheets`, and `slides`. Version 4.1.0 is the first one with this file.

1. Open a document, spreadsheet, or presentation, and choose Extensions > Apps Script.
2. In Project Settings, turn on "Show "appsscript.json" manifest file in editor". This is needed for each script, or `appsscript.json` is not shown.
3. Open each file in the folder for the application in a text editor, copy all of it, and paste it over the whole contents of the file in Apps Script:

   | File in the folder | File in Apps Script |
   |---|---|
   | `Code.js.txt` | `Code.gs` |
   | `appsscript.json.txt` | `appsscript.json` |
   | `sidebar.html.txt` | `sidebar.html`. To create it, click + next to Files, choose HTML, and enter `sidebar` without the extension. |

4. Save all files, select the function `checkRuntime`, and run it. Google asks for permission the first time. The log shows `OK` if the regular expressions work.
5. Reload the document, spreadsheet, or presentation. The commands are in a submenu of the Extensions menu.

To update the add-on, download the new version and repeat steps 3 to 5.

The [web page](https://k-ujihara.github.io/ChemFormatter/google.html) has the same kind of files, built from the `master` branch. They may be newer than the release.

The script can access only the file that it is attached to. The time that each command took is in Executions in the Apps Script editor.

### Try it in other files

1. In the Apps Script editor, open Deploy > Test deployments.
2. Next to "Select type", choose "Editor add-on", and create a test with "Latest Code" and the document, spreadsheet, or presentation to use.
3. Save the test, select it, and run it. The file opens with the add-on.

Each file has to be added in this way. To use the add-on in all files, it has to be published on the Google Workspace Marketplace. "New deployment" alone does not do that.

## Google Docs

The script for Google Docs is built in `dist-docs`. Follow the steps in [Install](#install) with a document and the files for Google Docs. Select text, and choose a command in the submenu of the Extensions menu or in the sidebar.

- Subscripts, superscripts, italic, and bold are applied as formatting. Small capitals are always Unicode characters, such as `ʟ`. A setting in the sidebar changes subscripts and superscripts to Unicode characters.
- All commands are available, including "Style as char" and the NMR commands.
- Text is analyzed separately on each side of an image in a paragraph.
- NMR data is converted only in paragraphs that contain nothing but text. When a table at the end of a document is converted, an empty paragraph remains, because Google Docs does not allow the last one to be removed.
- The NMR format is saved in the document for this script only. The Word add-ins do not read it, and the menu does not show which format is selected. The sidebar does.

What to check in the actual Google Docs:

- `checkRuntime` succeeds. The rules need the `d` flag and lookbehind in regular expressions.
- The time from a click to the result is acceptable, also for a selection of several pages.
- The selection remains after formatting, and when a button in the sidebar is clicked.
- How many times Undo has to be used to restore the text.
- `HC#CCH2OH`: the `≡` keeps the font, size, and color of the `#`.
- `L-phenylalanine` becomes `ʟ-phenylalanine`, and the size and the font stay the same, also in headings.
- With the setting for Unicode characters in the sidebar turned on, `CH3` becomes `CH₃`, also from the menu and in other documents. The setting is saved for each user.
- Style as char: the time for a long paragraph, because each character is handled separately.
- NMR Spec: `1.45 (1H, s), 1.55 (3H, d, J = 1.3 Hz, CH3)` becomes a table with a paragraph for each peak, and clicking again restores it. Also try it at the end of a document, in a list, and with a subscript in the comment.
- NMR Format: the selected format is still selected after the document and the sidebar are opened again.
- Text in tables, lists, and footnotes, and text next to images.

## Google Sheets

The script for Google Sheets is built in `dist-sheets`. Follow the steps in [Install](#install) with a spreadsheet and the files for Google Sheets. Select cells, and choose a command in the submenu of the Extensions menu or in the sidebar.

Google Sheets does not let scripts make a part of a cell subscript or superscript, so the result is different from that in Google Docs:

- Subscripts and superscripts become Unicode characters, such as `CH₃OH`, as in the web add-in for Excel. Characters that have no such form, such as the subscript D of `[α]D`, stay as they are, and a message says so.
- Italic and bold are applied as formatting. Small capitals become Unicode characters, such as `ʟ-Ala`.
- The whole text of each selected cell is formatted. Numbers, dates, and formulas are left alone.
- "Style as char" and the NMR commands are not available.

What to check in the actual Google Sheets:

- `checkRuntime` succeeds, and the commands are in the Extensions menu.
- The font, color, and links of a cell remain when `CH3OH` becomes `CH₃OH`.
- Text that starts with `=` or `+`, and text that becomes only digits, such as `¹³` with "Sub. Digit Change", remains text.
- The time for a column of several hundred cells, and how many times Undo has to be used.

## Google Slides

The script for Google Slides is built in `dist-slides`. Follow the steps in [Install](#install) with a presentation and the files for Google Slides.

- Select text, table cells, or shapes. The whole text of selected cells and shapes is formatted, including tables and groups. When only slides are selected, nothing is formatted.
- Subscripts, superscripts, italic, and bold are applied as formatting. Small capitals are always Unicode characters, such as `ʟ`. A setting in the sidebar changes subscripts and superscripts to Unicode characters.
- The NMR commands are not available, as in PowerPoint.

What to check in the actual Google Slides:

- `checkRuntime` succeeds, and the commands are in the Extensions menu.
- `HC#CCH2OH`: the `≡` keeps the font, size, and color of the `#`, and only the 2 becomes subscript.
- `L-phenylalanine` becomes `ʟ-phenylalanine`, and the size and the font stay the same.
- With the setting for Unicode characters in the sidebar turned on, `CH3` becomes `CH₃`, also from the menu.
- In a shape whose text shrinks to fit, the size of the other text does not change.
- The selection remains after formatting, and when a button in the sidebar is clicked.
- Selected text, table cells including merged ones, a group, and speaker notes.

## Development

### Build

Node.js 22.18 or later is required.

```
npm install
npm run build
```

This creates a folder for each application: `dist-docs` for Google Docs, `dist-sheets` for Google Sheets, and `dist-slides` for Google Slides. Paste the files as in [Install](#install), or send them with one command as follows.

### Send the files with one command

[clasp](https://github.com/google/clasp) sends the files, so that they do not have to be pasted. Set it up once after `npm install`:

1. Turn on the Google Apps Script API at https://script.google.com/home/usersettings.
2. Run `npx clasp login`.
3. Create a document, a spreadsheet, and a presentation, and open Extensions > Apps Script in each. The script ID is in Project Settings. Each of the three has its own ID.
4. Create these three files in this folder:

   | Application | File | Contents |
   |---|---|---|
   | Google Docs | `.clasp-docs.json` | `{ "scriptId": "<script ID>", "rootDir": "dist-docs" }` |
   | Google Sheets | `.clasp-sheets.json` | `{ "scriptId": "<script ID>", "rootDir": "dist-sheets" }` |
   | Google Slides | `.clasp-slides.json` | `{ "scriptId": "<script ID>", "rootDir": "dist-slides" }` |

After that, this builds the scripts and sends all three. Reload the document, spreadsheet, and presentation to use them.

```
npm run push
```

It needs all three files, and stops at the first error. To send only one script, use `npm run push:docs`, `npm run push:sheets`, or `npm run push:slides`, which need only the file for that application.

These commands replace all files of the scripts, so changes made in the Apps Script editor are lost. The `.clasp-*.json` files, which contain the script IDs, are not committed. The login is saved in `.clasprc.json` in your home folder. Do not share that file.

### Test

Run `npm test` and `npm run typecheck` after changes. `npm test` also builds `dist-docs`, `dist-sheets`, and `dist-slides`.

### Release

`build.ps1` in the parent folder creates `ChemFormatter-GoogleAddOn-<version>.zip` in `artifacts`, together with the installers. Add it to the release on GitHub.

## Structure

| Location | Role |
|---|---|
| `../ChemFormatter.WebAddIn/src/core` | Analysis. Shared with the web add-in, not copied. |
| `src/docs.ts` | Reads the selection and applies the commands in Google Docs |
| `src/nmr.ts` | Converts NMR data in Google Docs |
| `src/sheets.ts` | Reads the selected cells and applies the commands in Google Sheets |
| `src/slides.ts` | Reads the selection and applies the commands in Google Slides |
| `src/main-docs.ts`, `src/main-sheets.ts`, `src/main-slides.ts` | Functions that Google Docs, Google Sheets, and Google Slides call. Add new ones to `scripts/build.mjs` too. |
| `src/addon.ts` | Menu, sidebar, and `checkRuntime`, shared by all |
| `static` | Manifest and sidebar |
