# ChemFormatter Office Web Add-in

English | [日本語](README.ja.md)

A version of ChemFormatter built with Office.js. Unlike the VSTO add-ins, it is designed to run on Mac and in Office on the web as well as on Windows. It adds a ChemFormatter tab to the ribbon, and a task pane with the same buttons.

> [!NOTE]
> The automated tests use simulated Office objects, so check changes in the actual Office applications too.

## Differences from the VSTO add-ins

| | Web add-in |
|---|---|
| Word | All features. Small capitals are always Unicode characters, such as `ʟ`. "Style as char" converts formatted small capitals only with WordApiDesktop 1.3. |
| PowerPoint | The same features. Requires PowerPointApi 1.8. |
| Excel | In cells, all formatting becomes **Unicode characters**, such as `CH₃OH` and `𝑡-BuOH`, which has [limitations](#limitations-in-excel). There is no "Style as char" button. |
| Excel charts | Chart titles are not supported. |
| NMR (Word) | A table converted to text continues the paragraph above only when the selection starts in that paragraph. |

Word paragraphs are analyzed one at a time. The NMR format is saved in the same document property as in the VSTO add-in, so both can be used with the same document.

## Limitations in Excel

Office.js cannot format a part of a cell, so subscripts, superscripts, small capitals, italic, and bold become Unicode characters in cells.

- Subscripts and superscripts that do not exist in Unicode, such as the subscript D of [α]D, stay normal. A [message](#messages) says so.
- Unicode has no italic digits and no bold or italic punctuation, so those stay normal, such as the volume in a citation. There is no message if other text was changed.
- A search for normal letters may not find bold and italic characters, and some fonts do not have them. Some programs count such a character as two.
- Numbers, dates, and formulas are not changed.
- In shapes, subscripts and superscripts become Unicode characters too, because Office.js cannot format them there.

The task pane has these settings for Excel. Both are off by default.

- Italic and bold in shapes are normally formatting. A setting changes them to Unicode characters, as in cells. What does not exist in Unicode, such as italic digits, is still formatted there.
- Another setting makes bold and italic characters sans-serif, such as `𝘵-BuOH`.

## Unicode characters instead of formatting

In Word and PowerPoint, the task pane has a setting to use Unicode characters, such as `CH₃OH`, instead of formatting. Another setting allows characters that take two UTF-16 code units, so that "Style as char" converts bold and italic characters too, such as `𝑡𝑒𝑟𝑡` and `𝟏𝐚`, and the superscript q becomes `𐞥`. A third one makes bold and italic sans-serif, such as `𝘵𝘦𝘳𝘵`. In all three applications, a setting reads 13CO2 as 13 molecules of CO₂ and not as ¹³CO₂. All are off by default. They also apply to the ribbon buttons, and are saved in the same way as the setting for [messages](#messages).

## Messages

When a ribbon button cannot format the text, nothing is shown by default. To show the reason in a dialog, open the task pane with the ChemFormatter button and turn on the setting there. The setting is saved on each computer, and may be separate for Word, Excel, and PowerPoint. The buttons in the task pane always show the result in the task pane.

## Install

Open https://k-ujihara.github.io/ChemFormatter/ and use one of these ways.

- Windows: download `install.cmd` and double-click it. It saves `manifest.xml` in `%LOCALAPPDATA%\ChemFormatter` and registers it for the current user. Administrator rights are not required. `uninstall.cmd` removes the add-in.
- Mac: use the commands [below](#mac).
- Office on the web: download `manifest.xml` and upload it as described in [Microsoft's documentation](https://learn.microsoft.com/office/dev/add-ins/testing/sideload-office-add-ins-for-testing).
- For an organization: the administrator adds `manifest.xml` in the Microsoft 365 admin center.

The add-in is not updated automatically. It stays at the installed version until you install it again in the same way. To install an older version, use its `install.cmd` or Mac command in [Versions](https://k-ujihara.github.io/ChemFormatter/#versions) on the download page.

### Mac

Paste this into Terminal. If macOS asks for access to data from other apps, allow it.

```
for app in Word Excel Powerpoint; do
  dir="$HOME/Library/Containers/com.microsoft.$app/Data/Documents/wef"
  mkdir -p "$dir" && curl -fsSL -o "$dir/chemformatter.xml" https://k-ujihara.github.io/ChemFormatter/manifest.xml
done
```

Then quit Word, Excel, and PowerPoint, open them again, and choose Home > Add-ins > ChemFormatter. To remove the add-in:

```
for app in Word Excel Powerpoint; do
  rm -f "$HOME/Library/Containers/com.microsoft.$app/Data/Documents/wef/chemformatter.xml"
done
```

## Development

These steps are only for development. Users of a deployed add-in do not need them. Node.js 22.18 or later is required. If Windows PowerShell refuses to run `npm`, use Command Prompt.

```
npm install
npm test
npm run typecheck
npm start
```

`npm start` builds `dist` and serves it at https://localhost:3000. The first time, it creates a development certificate and asks to trust it. To remove it, run `npx office-addin-dev-certs uninstall`.

Leave it running, and add the add-in to Word from another terminal. Use `excel` or `powerpoint` for the other applications.

```
npx office-addin-debugging start dist/manifest.xml desktop --app word --no-debug
```

To remove the add-in, run `npx office-addin-debugging stop dist/manifest.xml`. For Office on the web, upload `dist/manifest.xml` as described in [Microsoft's documentation](https://learn.microsoft.com/office/dev/add-ins/testing/sideload-office-add-ins-for-testing).

## Deployment

To publish a new version, raise the version in `Version.cs` and merge it into `master`. `.github/workflows/web-addin.yml` then adds it to GitHub Pages as `https://k-ujihara.github.io/ChemFormatter/<version>/`. Merging does not change versions that are already published. The download page lists all versions. If the version is not raised, only the pages and the Google add-on are updated, and the run shows a warning when the add-in has unpublished changes.

The same workflow publishes the built files of the [Google add-on](../ChemFormatter.GoogleAddOn/README.md) in `google/`. They are replaced at every merge that changes either add-in, also when the version is not raised.

To publish changes with the same version number:

1. Merge the changes into `master` without changing `Version.cs`.
2. On GitHub, open Actions > Web add-in and click "Run workflow".
3. Select the `master` branch, turn on "Publish the current version again, replacing its files", and click "Run workflow".

This replaces the files of the current version. Installed add-ins of that version use the new files without being installed again.

The `gh-pages` branch keeps the files of all versions. Do not delete it, because installed add-ins load their files from there.

To host it elsewhere, build with the HTTPS URL where the files will be hosted:

```
ADDIN_URL=https://example.com/chemformatter npm run build
```

In PowerShell, run `$env:ADDIN_URL = 'https://example.com/chemformatter'` first. Upload `dist` to that URL, and distribute `dist/manifest.xml`, for example from the Microsoft 365 admin center. To check the manifest, run `npx office-addin-manifest validate dist/manifest.xml`, which sends it to a Microsoft service.

## Structure

| Location | Role |
|---|---|
| `src/core` | Analysis, ported from `ChemFormatter.Lib`. Independent of Office. |
| `src/hosts` | Applies the results in each application |
| `src/commands.ts`, `src/taskpane.ts`, `src/message.ts` | Ribbon buttons, task pane, and message dialog |
| `src/settings.ts` | Settings of the user |
| `site` | Download page, and the page about the Google add-on |
| `scripts` | Build, publishing, development server, manifest, and icons |

The version comes from `Version.cs`, and the button labels from `ChemFormatter.Lib/Properties/Resources*.resx`. The rules are not shared with the C# code, so change both `ChemFormatter.Lib` and `src/core`.

Word add-ins cannot address text by position. `src/hosts/word-text.ts` therefore searches for a character and takes the occurrence with the same number. If the numbers of occurrences do not match, it stops without changing the document.
