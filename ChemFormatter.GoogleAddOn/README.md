# ChemFormatter for Google Docs (prototype)

English | [日本語](README.ja.md)

A prototype of ChemFormatter built with Google Apps Script. It has three features: Chem Formula, Ion Formula, and Chem Name.

> [!NOTE]
> The automated tests use simulated Google Docs objects. It also works in the actual Google Docs, but check changes there too.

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

## What to check in Google Docs

- `checkRuntime` succeeds. The rules need the `d` flag and lookbehind in regular expressions.
- The time from a click to the result is acceptable, also for a selection of several pages.
- The selection remains after formatting, and when a button in the sidebar is clicked.
- How many times Undo has to be used to restore the text.
- `HC#CCH2OH`: the `≡` keeps the font, size, and color of the `#`.
- `L-phenylalanine`: the L becomes smaller, also in headings. A fractional size such as 8.8 may be rounded.
- Text in tables, lists, and footnotes, and text next to images.

## Differences from the other versions

- Small capitals are made by reducing the font size to 80%, as in PowerPoint, because Apps Script has no small capitals. Each run makes them smaller again.
- Text is analyzed separately on each side of an image in a paragraph.

## Structure

| Location | Role |
|---|---|
| `../ChemFormatter.WebAddIn/src/core` | Analysis. Shared with the web add-in, not copied. |
| `src/docs.ts` | Reads the selection and applies the commands in Google Docs |
| `src/main.ts` | Functions that Google Docs calls. Add new ones to `scripts/build.mjs` too. |
| `static` | Manifest and sidebar |

Run `npm test` and `npm run typecheck` after changes. `npm test` also builds `dist`.
