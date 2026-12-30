# ChemFormatter Architecture

English | [日本語](ARCHITECTURE.ja.md)

ChemFormatter consists of three VSTO add-ins, for Word, Excel, and PowerPoint, and a library that they share. This document describes the overall structure for people who change the code. For usage, see [README.md](../README.md).

## Basic idea

Formatting is split into two stages.

1. **Analysis**: examines a string and makes a list of commands, such as "make this many characters from this position subscript". It does not depend on Office.
2. **Application**: applies the commands to the document through the API of each Office application.

The chemical rules are written only once, in the shared library, and the differences between the applications stay on the application side. Because analysis works on plain strings, it can be tested without Office.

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
| `ChemFormatter.Lib` | Analysis, command definitions, progress and About dialogs (WPF), icons, translations |
| `ChemFormatter.WordAddIn` and the other two add-ins | Ribbon, reading the selection, applying commands |
| `ChemFormatter.LibTests` | Unit tests of the shared library |
| `Installer/ChemFormatter.Msi` | MSI package (WiX) |
| `Installer/ChemFormatter.Setup` | Setup program that also installs the prerequisite runtimes (WiX Burn) |
| `Ribbon.ttinclude` | T4 template of the ribbon, shared by the three add-ins |
| `Version.cs` | The only place where the version is defined |

Everything targets .NET Framework 4.8.1.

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
| Style as characters | `StyleByCharQuery` | Converts between subscript/superscript formatting and Unicode characters |
| NMR | `NMRSpectrumQuery` | Converts between a tab-separated table and running text |

The regular expressions used by the first four are in `CommandFactory`.

### Normalization and character positions

`Utility.Normalize` replaces full-width letters and digits, en dashes, and so on with their plain counterparts to simplify analysis. It always converts **one character to one character**, so positions found by analysis are valid in the original document. A conversion that changes the number of characters would shift the formatting to the wrong place.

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
- **Replacing and converting characters**: `ReplaceStringCommand`, `StyleByCharCommand`, `UnstyleByCharCommand`
- **Editing**: `ChangeSelectionCommand`, `MoveToCommand`, `TypeTextCommand`, `TypeParagraphCommand`, `TypeBackspaceCommand`, `CopyAndPasteCommand`, `FontResetCommand`, `EnableItalicCommand`

Positions count from 0 at the start of the selected text. Converting them to positions in the document is the job of the application side.

The results of `ChangeScriptCommand` and `StyleByCharCommand` depend on the current formatting. Analysis does not know the formatting, so the application side decides.

## Differences between the applications

| | Word | Excel | PowerPoint |
|---|---|---|---|
| Applying class | `WordApplyer` | `Applyer` | `Applyer` |
| Operates on | `Selection` | `Characters` of a cell or shape | `TextRange.Characters` |
| Selections handled | Text, table columns, shapes | Cells, shapes, chart titles | Text |
| Small capitals | Sets `SmallCaps` and converts to lowercase | Font size × 0.8 | Font size × 0.8 |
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

`build.ps1` does everything from building to creating the installers.

```mermaid
flowchart TD
    V["Version.cs"] --> B
    V --> M
    B["MSBuild<br/>library and add-ins"] --> T["dotnet test<br/>ChemFormatter.LibTests"]
    T --> M["ChemFormatter.Msi<br/>ChemFormatter-version.msi"]
    M --> S["ChemFormatter.Setup<br/>ChemFormatterSetup-version.exe"]
    M --> A["artifacts"]
    S --> A
    H["SHA256SUMS.txt"] --> A
```

- Building the add-ins requires MSBuild from Visual Studio. The .NET SDK does not include the VSTO build tasks.
- VSTO manifests must be signed. Unless a certificate is specified, `Directory.Build.targets` creates a self-signed key on the first build. The key is not in the repository.
- Building a VSTO project normally registers the add-in for the current user. `build.ps1` passes `RegisterAddIn=false` to prevent this.

The setup program installs the following in order. It downloads the runtimes from Microsoft only when they are missing.

```mermaid
flowchart LR
    N[".NET Framework 4.8.1"] --> O["VSTO runtime"] --> P["ChemFormatter MSI"]
    P --> F["ChemFormatter folder<br/>in Program Files"]
    P --> G["Office add-in registration in HKLM<br/>both 64-bit and 32-bit"]
```

The MSI writes to both registry views so that both 64-bit and 32-bit Office can find the add-ins.

## Adding a feature

1. Add an analysis class with `MakeCommand` to `ChemFormatter.Lib`.
2. Add tests to `ChemFormatter.LibTests`.
3. If the existing commands are not enough, add one to `PCommand.cs` and handle it in all three applying classes. They ignore commands they do not know, so a missing case does not cause an error.
4. Add an icon to `ChemFormatter.Lib/Resources` and texts to `Resources.resx` and `Resources.ja.resx`, and expose them in `CommonResourceManager`.
5. Add the button to `Ribbon.ttinclude` and each `Ribbon.tt`, and regenerate `Ribbon.cs`.
6. Add a click handler to each `ThisAddIn.cs` that passes the analysis function to `Fire`.

The applying classes and the ribbon have no automated tests, so check them in the actual Office applications.
