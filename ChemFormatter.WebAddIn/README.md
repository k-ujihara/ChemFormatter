# ChemFormatter Office Web Add-in

English | [日本語](README.ja.md)

A version of ChemFormatter built with Office.js. Unlike the VSTO add-ins, it is designed to run on Mac and in Office on the web as well as on Windows. It adds a ChemFormatter tab to the ribbon, and a task pane with the same buttons.

> [!NOTE]
> The automated tests use simulated Office objects, so check changes in the actual Office applications too.

## Differences from the VSTO add-ins

| | Web add-in |
|---|---|
| Word | All features. "Small capitals" need WordApiDesktop 1.3; elsewhere the letter is made smaller. |
| PowerPoint | The same features. Requires PowerPointApi 1.8. |
| Excel | Subscripts and superscripts become **Unicode characters**, such as `CH₃OH`, because Office.js cannot format a part of a cell. Italic, bold, and small letters are not applied in cells, and a message says so. There is no "Style as char" button. |
| Excel charts | Chart titles are not supported. |
| NMR (Word) | A table converted to text continues the paragraph above only when the selection starts in that paragraph. |

Word paragraphs are analyzed one at a time. The NMR format is saved in the same document property as in the VSTO add-in, so both can be used with the same document.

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

To publish a new version, raise the version in `Version.cs` and merge it into `master`. `.github/workflows/web-addin.yml` then adds it to GitHub Pages as `https://k-ujihara.github.io/ChemFormatter/<version>/`. Published versions never change, and the download page lists them. If the version is not raised, only the download page is updated, and the run shows a warning when the add-in has unpublished changes.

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
| `site` | Download page |
| `scripts` | Build, publishing, development server, manifest, and icons |

The version comes from `Version.cs`, and the button labels from `ChemFormatter.Lib/Properties/Resources*.resx`. The rules are not shared with the C# code, so change both `ChemFormatter.Lib` and `src/core`.

Word add-ins cannot address text by position. `src/hosts/word-text.ts` therefore searches for a character and takes the occurrence with the same number. If the numbers of occurrences do not match, it stops without changing the document.
