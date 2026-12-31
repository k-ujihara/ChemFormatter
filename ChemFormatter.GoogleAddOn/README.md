# ChemFormatter for Google Docs, Google Sheets, and Google Slides (prototype)

English | [日本語](README.ja.md)

A prototype of ChemFormatter built with Google Apps Script. In Google Docs, it has all the features of the Word add-ins. For the others, see [Google Sheets](#google-sheets) and [Google Slides](#google-slides).

> [!NOTE]
> The automated tests use simulated Google objects. The scripts also work in the actual Google Docs, Google Sheets, and Google Slides, but check changes there too.

## Try it

Node.js 22.18 or later is required.

```
npm install
npm run build
```

1. Create a test document in Google Docs, and open Extensions > Apps Script.
2. In Project Settings, turn on "Show "appsscript.json" manifest file in editor".
3. Replace the contents of `appsscript.json` and `Code.gs` with those of `dist/appsscript.json` and `dist/Code.js`.
4. Add an HTML file named `sidebar`, and replace its contents with those of `dist/sidebar.html`.
5. Save, select the function `checkRuntime`, and run it. Google asks for permission the first time. The log shows `OK` if the regular expressions work.
6. Reload the document. The commands are in a submenu of the Extensions menu.

The script can access only the document that it is attached to. The time that each command took is in Executions in the Apps Script editor.

### Update with one command

[clasp](https://github.com/google/clasp) sends the files, so that they do not have to be pasted. Set it up once:

1. Turn on the Google Apps Script API at https://script.google.com/home/usersettings.
2. Run these commands. The script ID is in Project Settings in the Apps Script editor.

```
npx clasp login
npx clasp clone-script <script ID> --rootDir dist
```

After that, this builds the script and sends it. Reload the document to use it.

```
npm run push
```

This replaces all files of the script, so changes made in the Apps Script editor are lost. `.clasp.json`, which contains the script ID, is not committed. The login is saved in `.clasprc.json` in your home folder. Do not share that file.

### Try it in other documents

1. In the Apps Script editor, open Deploy > Test deployments.
2. Next to "Select type", choose "Editor add-on", and create a test with "Latest Code" and the document to use.
3. Save the test, select it, and run it. The document opens with the add-on.

Each document has to be added in this way. To use the add-on in all documents, it has to be published on the Google Workspace Marketplace. "New deployment" alone does not do that.

## Google Sheets

The script for Google Sheets is separate, and is built in `dist-sheets`. Follow the steps in [Try it](#try-it) with a spreadsheet and the files in `dist-sheets`. Select cells, and choose a command in the submenu of the Extensions menu or in the sidebar.

Google Sheets does not let scripts make a part of a cell subscript or superscript, so the result is different from that in Google Docs:

- Subscripts and superscripts become Unicode characters, such as `CH₃OH`, as in the web add-in for Excel. Characters that have no such form, such as the subscript D of `[α]D`, stay as they are, and a message says so.
- Italic and bold are applied as formatting. Small capitals become Unicode characters, such as `ʟ-Ala`.
- The whole text of each selected cell is formatted. Numbers, dates, and formulas are left alone.
- "Style as char" and the NMR commands are not available.

To send the files with clasp, create `.clasp-sheets.json` in this folder after `npx clasp login`:

```
{ "scriptId": "<script ID>", "rootDir": "dist-sheets" }
```

After that, run `npm run push:sheets`. This file is not committed.

What to check in the actual Google Sheets:

- `checkRuntime` succeeds, and the commands are in the Extensions menu.
- The font, color, and links of a cell remain when `CH3OH` becomes `CH₃OH`.
- Text that starts with `=` or `+`, and text that becomes only digits, such as `¹³` with "Sub. Digit Change", remains text.
- The time for a column of several hundred cells, and how many times Undo has to be used.

## Google Slides

The script for Google Slides is built in `dist-slides`. Follow the steps in [Try it](#try-it) with a presentation and the files in `dist-slides`.

- Select text, table cells, or shapes. The whole text of selected cells and shapes is formatted, including tables and groups. When only slides are selected, nothing is formatted.
- Subscripts, superscripts, italic, and bold are applied as formatting. Small capitals are made by reducing the font size to 80%, as in PowerPoint. A setting in the sidebar changes subscripts, superscripts, and small capitals to Unicode characters.
- The NMR commands are not available, as in PowerPoint.

To send the files with clasp, create `.clasp-slides.json` in the same way as for Google Sheets, with `dist-slides` as `rootDir`, and run `npm run push:slides`.

What to check in the actual Google Slides:

- `checkRuntime` succeeds, and the commands are in the Extensions menu.
- `HC#CCH2OH`: the `≡` keeps the font, size, and color of the `#`, and only the 2 becomes subscript.
- `L-phenylalanine`: the L becomes smaller, also in a title.
- With the setting for Unicode characters in the sidebar turned on, `CH3` becomes `CH₃` and `L-Ala` becomes `ʟ-Ala`, also from the menu.
- In a shape whose text shrinks to fit, the size of the other text does not change.
- The selection remains after formatting, and when a button in the sidebar is clicked.
- Selected text, table cells including merged ones, a group, and speaker notes.

## What to check in Google Docs

- `checkRuntime` succeeds. The rules need the `d` flag and lookbehind in regular expressions.
- The time from a click to the result is acceptable, also for a selection of several pages.
- The selection remains after formatting, and when a button in the sidebar is clicked.
- How many times Undo has to be used to restore the text.
- `HC#CCH2OH`: the `≡` keeps the font, size, and color of the `#`.
- `L-phenylalanine`: the L becomes smaller, also in headings. A fractional size such as 8.8 may be rounded.
- With the setting for Unicode characters in the sidebar turned on, `CH3` becomes `CH₃` and `L-Ala` becomes `ʟ-Ala`, also from the menu and in other documents. The setting is saved for each user.
- Style as char: the time for a long paragraph, because each character is handled separately.
- NMR Spec: `1.45 (1H, s), 1.55 (3H, d, J = 1.3 Hz, CH3)` becomes a table with a paragraph for each peak, and clicking again restores it. Also try it at the end of a document, in a list, and with a subscript in the comment.
- NMR Format: the selected format is still selected after the document and the sidebar are opened again.
- Text in tables, lists, and footnotes, and text next to images.

## Differences of Google Docs from the other versions

- Small capitals are made by reducing the font size to 80%, as in PowerPoint, because Apps Script has no small capitals. Each run makes them smaller again. With the setting for Unicode characters, they become characters such as `ʟ`.
- Text is analyzed separately on each side of an image in a paragraph.
- NMR data is converted only in paragraphs that contain nothing but text. When a table at the end of a document is converted, an empty paragraph remains, because Google Docs does not allow the last one to be removed.
- The NMR format is saved in the document for this script only. The Word add-ins do not read it, and the menu does not show which format is selected. The sidebar does.

## Structure

| Location | Role |
|---|---|
| `../ChemFormatter.WebAddIn/src/core` | Analysis. Shared with the web add-in, not copied. |
| `src/docs.ts` | Reads the selection and applies the commands in Google Docs |
| `src/nmr.ts` | Converts NMR data in Google Docs |
| `src/sheets.ts` | Reads the selected cells and applies the commands in Google Sheets |
| `src/slides.ts` | Reads the selection and applies the commands in Google Slides |
| `src/main.ts`, `src/main-sheets.ts`, `src/main-slides.ts` | Functions that Google Docs, Google Sheets, and Google Slides call. Add new ones to `scripts/build.mjs` too. |
| `src/addon.ts` | Menu, sidebar, and `checkRuntime`, shared by all |
| `static` | Manifest and sidebar |

Run `npm test` and `npm run typecheck` after changes. `npm test` also builds `dist`, `dist-sheets`, and `dist-slides`.
