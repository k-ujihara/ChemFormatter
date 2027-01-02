# ChemFormatter Architecture

ChemFormatter has three versions: three VSTO add-ins for Word, Excel, and PowerPoint with a library that they share, a web add-in for the same applications, and an add-on for Google Docs, Google Sheets, and Google Slides. The web add-in and the Google add-on are written in TypeScript and share the analysis code, so the analysis is implemented twice: in C# and in TypeScript. This document describes the overall structure for people who change the code. For usage, see [README.md](../README.md).

The sections up to "Build and installers" are about the VSTO add-ins. The other two have the same basic idea and are described in [Web add-in](#web-add-in) and [Google add-on](#google-add-on).

## Basic idea

Formatting is split into two stages.

1. **Analysis**: examines a string and makes a list of commands, such as "make this many characters from this position subscript". It does not depend on Office.
2. **Application**: applies the commands to the document through the API of each Office application.

For the three VSTO add-ins, the chemical rules are written only once, in the shared library, and the differences between the applications stay on the application side. Because analysis works on plain strings, it can be tested without Office.

```mermaid
flowchart LR
    A["Selected text<br/>CH3OH"] --> B["Normalization<br/>Utility.Normalize"]
    B --> C["Analysis<br/>ChemFormulaQuery.MakeCommand"]
    C --> D["Commands<br/>SubscriptCommand(2, 1)"]
    D --> E["Application<br/>WordApplyer / Applyer"]
    E --> F["Formatted text<br/>CH₃OH"]
```

## Projects

Arrows point from the dependent side to what it depends on.

```mermaid
flowchart TB
    subgraph Host["Office applications"]
        W["Word"]
        X["Excel"]
        P["PowerPoint"]
    end
    subgraph AddIns["VSTO add-ins"]
        WA["ChemFormatter.WordAddIn"]
        XA["ChemFormatter.ExcelAddIn"]
        PA["ChemFormatter.PowerPointAddIn"]
    end
    Lib["ChemFormatter.Lib<br/>analysis, commands, common UI, resources"]
    Tests["ChemFormatter.LibTests<br/>MSTest"]

    WA -->|"Interop"| W
    XA -->|"Interop"| X
    PA -->|"Interop"| P
    WA --> Lib
    XA --> Lib
    PA --> Lib
    Tests --> Lib
```

| Location | Role |
|---|---|
| `ChemFormatter.Lib` | Analysis, command definitions, progress, settings, and About dialogs (WPF), icons, translations |
| `ChemFormatter.WordAddIn` and the other two add-ins | Ribbon, reading the selection, applying commands |
| `ChemFormatter.LibTests` | Unit tests of the shared library |
| `Installer/ChemFormatter.Msi` | MSI package (WiX) |
| `Installer/ChemFormatter.Setup` | Setup program that also installs the prerequisite runtimes (WiX Burn) |
| `Ribbon.ttinclude` | T4 template of the ribbon, shared by the three add-ins |
| `Version.cs` | The only place where the version is defined, including that of the web add-in |
| `ChemFormatter.WebAddIn` | Web add-in (Office.js). Not part of the solution. |
| `ChemFormatter.GoogleAddOn` | Google add-on (Apps Script). Not part of the solution. |

Everything except the web add-in targets .NET Framework 4.8.1.

## From a click to formatted text

This is what happens when the "chemical formula" button is clicked in Word.

```mermaid
sequenceDiagram
    actor User
    participant R as Ribbon
    participant T as ThisAddIn
    participant D as ProgressDialog
    participant Q as ChemFormulaQuery
    participant A as WordApplyer
    participant W as Word

    User->>R: Click the button
    R->>T: ButtonChemFormular_Click
    T->>D: Execute(operation)
    Note over D: The operation runs on a BackgroundWorker
    D->>T: _Fire
    T->>W: Get Selection.Text
    W-->>T: Text
    T->>T: Utility.Normalize
    T->>Q: MakeCommand(text)
    Q-->>T: Commands
    T->>A: Apply(commands)
    loop For each command
        A->>W: Select the range and set its format
    end
    A->>W: Restore the selection
    D-->>T: Done
```

The entry point is `ThisAddIn.Fire` in every add-in. It takes the analysis function as a `Func<string, IEnumerable<PCommand>>`, so the buttons differ only in the function they pass. The exception is the NMR button, which calls the analysis and `WordApplyer` directly, without the progress dialog.

## Analysis

Most analysis classes have a static `MakeCommand(string)`, which makes commands from the positions of named groups in regular expressions. Only `NMRSpectrumQuery` is used as an instance, because it holds the output format.

| Feature | Class | Main output |
|---|---|---|
| Sub-digits | `RDigitQuery` | Cycles through normal, subscript, and superscript |
| Chemical formula | `ChemFormulaQuery` | Subscripts, italic prefixes, D/L in small capitals, `#` to `≡` |
| Ion formula | `IonFormulaQuery` | Subscripts, superscript charges, `#` to `≡` |
| Chemical name | `ChemNameQuery` | Italic prefixes, stereodescriptors, and element symbols; D/L in small capitals |
| Journal reference | `JournalReferenceQuery` | Italic journal names, bold or italic years and volumes (ACS, Nature, and IEEE styles) |
| Optical rotation | `AlphaDQuery` | `a` to `α`, subscript, superscript, italic |
| Style as characters | `StyleByCharQuery` | Converts between subscript, superscript, small capital, and (with a setting) bold and italic formatting and Unicode characters |
| NMR | `NMRSpectrumQuery` | Converts between a tab-separated table and running text |

The regular expressions used by the first four are in `CommandFactory`. [FORMATTING_RULES.md](FORMATTING_RULES.md) describes the rules of all features, with examples.

In ion formulas, a digit before the sign can be a charge, as in Fe3+, or a number of atoms, as in NO3-. `SingleChargeIons` and `src/core/ions.ts` of the web add-in decide, with the rules in [Ion formula](FORMATTING_RULES.md#ion-formula). Both files have the same lists, such as ligands and highest oxidation states, and a test of the web add-in checks that the lists are equal. `ChemFormatter.LibTests/Ions.tsv` has ions with the correct result, and the tests of both versions read it. To correct the reading of an ion, add it to this file first.

`src/core/ambiguity.ts` and `AmbiguousIon.cs` find [ions with two readings](FORMATTING_RULES.md#ions-with-two-readings). The task pane of the web add-in and the sidebar of the Google add-on always show these warnings. The VSTO add-ins show them in a dialog after Ion Formula, only if the user turned this on in the settings dialog (Settings... on the ribbon). The default is off. `UserSettings` keeps the setting in the registry, under `HKEY_CURRENT_USER\Software\ChemFormatter`, so Word, Excel, and PowerPoint share it.

### Normalization and character positions

`Utility.Normalize` replaces full-width letters and digits, and so on with their plain counterparts to simplify analysis. It always converts **one character to one character**, so positions found by analysis are valid in the original document. A conversion that changes the number of characters would shift the formatting to the wrong place.

Minus signs, hyphens, and dashes are kept apart, because they [have different meanings](FORMATTING_RULES.md#steps-common-to-all-commands). In rules, use `Utility.Minus`, `Utility.Hyphen`, or `Utility.Range` (`MINUS`, `HYPHEN`, or `RANGE` in the web add-in) instead of `-`.

Only "Style as characters" skips normalization, because it handles the Unicode characters themselves.

## Commands

Commands are the contract between analysis and application. Neither side knows the other directly.

```mermaid
classDiagram
    class PCommand {
        <<abstract>>
    }
    class RangeCommand {
        <<abstract>>
        +int Start
        +int Length
    }
    class PositionCommand {
        <<abstract>>
        +int Position
    }
    class ReplaceStringCommand {
        +string Replacement
    }
    class TypeTextCommand {
        +string Text
    }
    PCommand <|-- RangeCommand
    PCommand <|-- PositionCommand
    PCommand <|-- TypeTextCommand
    RangeCommand <|-- SubscriptCommand
    RangeCommand <|-- ItalicCommand
    RangeCommand <|-- ReplaceStringCommand
    PositionCommand <|-- MoveToCommand
```

The diagram shows only representative commands. All of them fall into three groups.

- **Formatting**: `ItalicCommand`, `BoldCommand`, `SmallCapitalCommand`, `SubscriptCommand`, `SuperscriptCommand`, `ChangeScriptCommand`
- **Replacing and converting characters**: `ReplaceStringCommand`, `CharacterCommand`, `StyleByCharCommand`, `UnstyleByCharCommand`
- **Editing**: `ChangeSelectionCommand`, `MoveToCommand`, `TypeTextCommand`, `TypeParagraphCommand`, `TypeBackspaceCommand`, `CopyAndPasteCommand`, `FontResetCommand`, `EnableItalicCommand`

Positions count from 0 at the start of the selected text. Converting them to positions in the document is the job of the application side.

The results of `ChangeScriptCommand` and `StyleByCharCommand` depend on the current formatting. Analysis does not know the formatting, so the application side decides.

Commands other than those for NMR normally keep the length of the text. The exception is Unicode characters that take two UTF-16 code units, such as the italic 𝑡 and the superscript 𐞥, which are used only with a setting. `StyleByCharQuery` and `CharacterFormatting` therefore return the commands for characters last and in order from the end of the text, so that the positions of the remaining commands stay valid. Word changes the font of such a character to Cambria Math, so the Word add-ins set the original font again.

### Unicode characters instead of formatting

If the user turned on the setting for Unicode characters, `CharacterFormatting` (`src/core/unicode.ts` in TypeScript) changes the commands between analysis and application. It replaces the commands for subscripts, superscripts, and small capitals with `CharacterCommand`, which puts in a character such as ₃ and removes the subscript or superscript formatting. When a character does not exist in Unicode, such as the subscript D, the original command stays. The analysis rules do not know about the setting. Style as characters and NMR do not use it.

The Google add-on has the same kind of setting for bold and italic. `withMathCharacters` in `src/core/unicode.ts` goes around the other conversion and replaces letters with characters such as 𝑡. It reads such characters as plain letters, so that the text can be formatted again.

Small capitals do not depend on the setting. Every application replaces the letter with a character such as ʟ. `Utility.Normalize` reads ᴅ and ʟ as D and L, so that the text can be formatted again.

The default is formatting. `UserSettings` keeps the setting in the registry, the web add-in in `localStorage`, and the Google add-on in the user properties of the script. Cells in the web add-in for Excel and in Google Sheets always use characters. In the Excel VSTO add-in, formulas and numbers are skipped when the setting is on, because a part of their text cannot be replaced.

### Formulas without isotopes

This setting is a part of the analysis. `ChemFormulaQuery` and `IonFormulaQuery` have a parameter that leaves out the mass numbers, and `src/core/features.ts` has a second set of features, `FEATURES_WITHOUT_ISOTOPES`. The caller reads the setting, so the analysis does not depend on where it is saved. It is kept in the same places as the setting for Unicode characters.

## Differences between the applications

| | Word | Excel | PowerPoint |
|---|---|---|---|
| Applying class | `WordApplyer` | `Applyer` | `Applyer` |
| Operates on | `Selection` | `Characters` of a cell or shape | `TextRange.Characters` |
| Selections handled | Text, table columns, shapes | Cells, shapes, chart titles | Text |
| Small capitals | Unicode character, such as ʟ | Unicode character (not in formulas) | Unicode character |
| Progress dialog | Yes (except NMR) | Yes | No |
| NMR | Supported | Not supported | Not supported |

NMR is only for Word because it needs editing operations such as typing paragraphs and copying and pasting. The `Applyer` classes of Excel and PowerPoint throw `ApplicationException` when they receive those commands.

## NMR spectra

Whether a table or running text is selected is determined by trying each analysis in turn. If neither matches, nothing happens.

```mermaid
flowchart TD
    S["Selected text"] --> T{"Can every line be parsed<br/>as a tab-separated table?"}
    T -->|"Yes"| U["Commands that make running text"]
    T -->|"No"| V{"Can every peak be parsed<br/>as running text?"}
    V -->|"Yes"| X["Commands that make a table"]
    V -->|"No"| Z["Do nothing"]
```

The result is typed after the original text, and the original is deleted at the end. Comments are copied from the original to keep their formatting.

`NMRFormat` selects the order of the output and whether *J* is italic. The Word add-in saves the selected format in the custom document property `NMR Format` and reads it when a document is opened. It does not write the property to a document that uses the default format and does not have the property yet.

[FORMATTING_RULES.md](FORMATTING_RULES.md#nmr) describes which peaks are read.

## Ribbon and translations

The ribbon code is generated from T4 templates.

```mermaid
flowchart LR
    I["Ribbon.ttinclude<br/>common button definitions"] --> T["Ribbon.tt of each add-in<br/>selects the buttons"]
    T --> C["Ribbon.cs of each add-in<br/>generated code"]
```

Do not edit `Ribbon.cs` directly. Change the templates and regenerate it. `AutoCorrectSaver.cs` in the Word add-in is also generated.

The displayed texts are in `ChemFormatter.Lib/Properties/Resources*.resx`. English is the default, with Japanese and Italian translations. At startup, each add-in gets the display language of Office and sets it to `CommonResourceManager.Culture`. Untranslated texts are shown in English. A test checks that the Japanese translation is complete.

## Build and installers

`build.ps1` does everything from building to creating the installers and the archive of the Google add-on.

```mermaid
flowchart TD
    V["Version.cs"] --> B
    V --> M
    B["MSBuild<br/>library and add-ins"] --> T["dotnet test<br/>ChemFormatter.LibTests"]
    T --> M["ChemFormatter.Msi<br/>ChemFormatter-version.msi"]
    M --> S["ChemFormatter.Setup<br/>ChemFormatterSetup-version.exe"]
    M --> A["artifacts"]
    S --> A
    V --> Z
    Z["npm test, export.mjs<br/>ChemFormatter-GoogleAddOn-version.zip"] --> A
    H["SHA256SUMS.txt"] --> A
```

- Building the add-ins requires MSBuild from Visual Studio. The .NET SDK does not include the VSTO build tasks.
- VSTO manifests must be signed. Unless a certificate is specified, `Directory.Build.targets` creates a self-signed key on the first build. The key is not in the repository.
- `.github/workflows/release.yml` runs `build.ps1` when a new version in `Version.cs` is merged into `master`, and publishes the files as a release. The self-signed key is a new one for each release. This does not matter to users, because Office trusts add-ins in Program Files.
- Building a VSTO project normally registers the add-in for the current user. `build.ps1` passes `RegisterAddIn=false` to prevent this.

The setup program installs the following in order. It downloads the runtimes from Microsoft only when they are missing.

```mermaid
flowchart LR
    N[".NET Framework 4.8.1"] --> O["VSTO runtime"] --> P["ChemFormatter MSI"]
    P --> F["ChemFormatter folder<br/>in Program Files"]
    P --> G["Office add-in registration in HKLM<br/>both 64-bit and 32-bit"]
```

The MSI writes to both registry views so that both 64-bit and 32-bit Office can find the add-ins.

## Web add-in

`ChemFormatter.WebAddIn` runs on Windows, Mac, and Office on the web. It is a web page that Office loads, so it cannot use `ChemFormatter.Lib`. It has the same two stages, analysis and application, ported to TypeScript.

```mermaid
flowchart LR
    subgraph Office["Office"]
        R["Ribbon"]
        T["Task pane"]
    end
    R --> C["commands.ts"]
    T --> P["taskpane.ts"]
    C --> D["run.ts<br/>selects the application"]
    P --> D
    D --> K["src/core<br/>analysis"]
    D --> H["src/hosts<br/>word.ts, excel.ts, powerpoint.ts"]
    H -->|"Office.js"| O["Document"]
```

| | VSTO add-ins | Web add-in |
|---|---|---|
| Analysis | `ChemFormatter.Lib` | `src/core` |
| Commands | Classes derived from `PCommand` | `Command` union type |
| Application | `WordApplyer`, `Applyer` | `src/hosts` |
| Ribbon | T4 templates | `manifest.xml`, created by `scripts/manifest.mjs` |
| Distribution | MSI and setup program | GitHub Pages |

The two share only `Version.cs`, the button labels in `Resources*.resx`, and the images of the icons. **The analysis rules are written twice**, so change both. Shared test files check that both give the same results, as described below. The NMR format is saved in the same document property, so both can be used with the same document.

### Checking that both versions agree

The C# tests (`ChemFormatter.LibTests`) and the TypeScript tests (`ChemFormatter.WebAddIn/tests/core.test.ts`) read the same files, which have a text and the correct result in each line. If a change to only one version affects any of these texts, a test fails.

| File in `ChemFormatter.LibTests` | Contents |
|---|---|
| `Formatting.tsv` | Chemical formulas, ion formulas, chemical names, references, and optical rotations. The formatting is written with tags such as `<sub>`. |
| `Ions.tsv` | Single ions, with the result in Unicode characters |
| `NmrPeaks.tsv` | Single NMR peaks, with the shift, integration, multiplicity, coupling constants, and comment that are read, or `not read` |

When you change a rule, add a line to one of these files first, and then change both versions and [FORMATTING_RULES.md](FORMATTING_RULES.md). Tests of the web add-in check the examples in that document. The files do not cover the other features: the conversion of whole NMR spectra, sub-digits, conversion between styles and Unicode characters, and the warnings about ions have separate tests in each version. The Google add-on uses the TypeScript code itself.

### Differences in application

- **Word**: Office.js cannot address text by position. `word-text.ts` searches for a character and takes the occurrence with the same number. If the numbers of occurrences do not match, it stops without formatting. Each paragraph is analyzed separately.
- **Excel**: Office.js cannot format a part of a cell. `src/core/unicode.ts` replaces subscripts, superscripts, small capitals, italic, and bold with Unicode characters in cells. Text in shapes gets italic and bold formatting, or characters with a setting.
- **PowerPoint**: `getSubstring` addresses text by position, as in the VSTO add-in.
- **NMR**: instead of a list of editing commands, `src/core/nmr.ts` returns the converted text and the positions of the parts to copy with their formatting.
- **Messages**: when a ribbon button cannot format the text, it shows the reason in a dialog only if the user turned this on in the task pane. The default is off. `src/settings.ts` saves the setting in `localStorage`, which the task pane and the page of the ribbon buttons share.

### Publishing

```mermaid
flowchart LR
    M["Merge into master"] --> A["GitHub Actions<br/>type check, tests"]
    A --> Q{"Is the version in<br/>Version.cs new?"}
    Q -->|"Yes"| N["Build and add<br/>the folder of the version"]
    Q -->|"No"| L["Update only the pages<br/>and the Google add-on"]
    N --> B["gh-pages branch<br/>all versions"]
    L --> B
    B --> G["GitHub Pages"]
```

Each version has its own URL, such as `https://k-ujihara.github.io/ChemFormatter/4.0.0/`, and its files do not change unless the workflow is run by hand to replace them. `manifest.xml` tells Office the buttons and the URLs of the pages of one version, so an installed add-in stays at that version until the user installs it again. Only Office.js itself, which is loaded from Microsoft, is updated independently.

The `gh-pages` branch keeps the files of all versions. If it is deleted, add-ins of older versions stop working at the next deployment. For development and installation, see [ChemFormatter.WebAddIn](../ChemFormatter.WebAddIn/README.md).

## Google add-on

`ChemFormatter.GoogleAddOn` runs in Google Docs, Google Sheets, and Google Slides. It is an Apps Script, which runs on Google's servers. It imports the analysis from `ChemFormatter.WebAddIn/src/core`, so a change to the rules there applies to both.

```mermaid
flowchart LR
    M["Extensions menu"] --> E["main-docs.ts, main-sheets.ts,<br/>main-slides.ts"]
    B["Sidebar"] --> E
    E --> A["addon.ts<br/>menu, sidebar, settings"]
    A --> K["src/core of the web add-in<br/>analysis"]
    E --> H["docs.ts, sheets.ts, slides.ts<br/>application"]
    H -->|"Apps Script"| O["Document"]
```

`scripts/build.mjs` bundles the code into one `Code.js` for each application, because Apps Script does not load modules: `dist-docs`, `dist-sheets`, and `dist-slides`. Apps Script finds only functions at the top level, so the script also adds one for each command and setting. Each script asks only for access to its own kind of file.

| | Google Docs | Google Sheets | Google Slides |
|---|---|---|---|
| Subscripts and superscripts | Formatting | Unicode characters | Formatting |
| Italic and bold | Formatting, or Unicode characters with a setting | Formatting, or Unicode characters with a setting | Formatting, or Unicode characters with a setting |
| Small capitals | Unicode character | Unicode character | Unicode character |
| Style as characters | Supported | Not supported | Supported |
| NMR | Supported | Not supported | Not supported |

- **Google Sheets**: a script can make a part of a cell italic or bold, but not subscript or superscript. `src/core/unicode.ts` replaces those with characters, as in Excel cells in the web add-in. Italic and bold become characters only with a setting.
- **Messages**: the sidebar shows the result of each command and the warnings about ions. Commands in the menu show a message only when something could not be formatted.

It is not yet on the Google Workspace Marketplace. Users paste the built files into Apps Script. They are in the archive of each release, which `build.ps1` creates. The workflow of the web add-in also publishes those of `master` on the [web page](https://k-ujihara.github.io/ChemFormatter/google.html). For installation and development, see [ChemFormatter.GoogleAddOn](../ChemFormatter.GoogleAddOn/README.md).

## Adding a feature

1. Add an analysis class with `MakeCommand` to `ChemFormatter.Lib`.
2. Add tests to `ChemFormatter.LibTests`. If the web add-in also has the feature, add its texts and correct results to `Formatting.tsv`, and the feature to the tests of both versions that read this file.
3. If the existing commands are not enough, add one to `PCommand.cs` and handle it in all three applying classes. They ignore commands they do not know, so a missing case does not cause an error.
4. Add an icon to `ChemFormatter.Lib/Resources` and texts to `Resources.resx` and `Resources.ja.resx`, and expose them in `CommonResourceManager`.
5. Add the button to `Ribbon.ttinclude` and each `Ribbon.tt`, and regenerate `Ribbon.cs`.
6. Add a click handler to each `ThisAddIn.cs` that passes the analysis function to `Fire`.
7. For the web add-in, port the analysis to `src/core/analyzers.ts`, add it to `src/core/features.ts`, and add a button to `scripts/manifest.mjs` and `static/taskpane.html`. Add the icon to `scripts/New-Icons.ps1` and run it. The feature reaches users only after the version in `Version.cs` is raised and they install the add-in again.
8. For the Google add-on, add the name of the feature and a function to `main-docs.ts`, `main-sheets.ts`, and `main-slides.ts`, whichever should have it, and the name of the function to `scripts/build.mjs`. The labels in the menu and the sidebar are in `src/strings.ts`.

The applying classes and the ribbon of the VSTO add-ins have no automated tests, and the web add-in and the Google add-on are tested with simulated objects, so check them in the actual Office and Google applications.
