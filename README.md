# ChemFormatter

English | [日本語](README.ja.md)

ChemFormatter is a chemical formatter add-in for Microsoft Word, Excel, and PowerPoint, and for Google Docs, Google Sheets, and Google Slides. There are three versions.

| | VSTO add-in | Web add-in | Google add-on |
|---|---|---|---|
| Applications | Word, Excel, PowerPoint | Word, Excel, PowerPoint | Google Docs, Google Sheets, Google Slides |
| Runs on | Windows | Windows, Mac, and Office on the web | Web browsers |
| Subscripts and superscripts in cells | Formatting | Unicode characters, such as CH₃OH | Unicode characters, such as CH₃OH |
| Italic and bold in cells | Yes | No | Yes |
| "Style as char" | Word, Excel, PowerPoint | Word, PowerPoint | Google Docs, Google Slides |
| NMR commands | Word | Word | Google Docs |
| Install | [Installer](#vsto-add-in) | [Web page](https://k-ujihara.github.io/ChemFormatter/) | [Web page](https://k-ujihara.github.io/ChemFormatter/google.html) |

For Microsoft Office on Windows, the VSTO add-in is recommended.

## Install

### VSTO add-in

Requirements: 64-bit Windows 10 version 20H2 or later, Windows 11, or Windows Server 2022 or later, and the desktop version of Microsoft Office (64-bit or 32-bit). Older versions of Windows, such as Windows 10 LTSC 2019 and Windows Server 2019, and 32-bit Windows are not supported.

- Download `ChemFormatterSetup-<version>.exe` from https://github.com/k-ujihara/ChemFormatter/releases .
- Close Word, Excel, and PowerPoint, and run it.

The setup downloads .NET Framework 4.8.1 and the Visual Studio 2010 Tools for Office Runtime from Microsoft if they are missing. It replaces ChemFormatter 3.0.x that was installed for all users. If the old version was installed for "Just me", uninstall it first.

For managed deployment, use `ChemFormatter-<version>.msi`, which requires both runtimes to be installed already. To choose the add-ins, set `ADDLOCAL`:

```
msiexec /i ChemFormatter-<version>.msi /qn ADDLOCAL=Main,Word,Excel
```

### Web add-in

Open https://k-ujihara.github.io/ChemFormatter/ and follow the instructions for your computer. For the differences from the VSTO add-in and for development, see [ChemFormatter.WebAddIn](ChemFormatter.WebAddIn/README.md).

### Google add-on

The add-on is not yet on the Google Workspace Marketplace. For now, download `ChemFormatter-GoogleAddOn-<version>.zip` from [Releases](https://github.com/k-ujihara/ChemFormatter/releases), and paste its code into the Apps Script of a document, spreadsheet, or presentation. Version 4.1.0 is the first one with this file. For the steps and the differences between the three applications, see https://k-ujihara.github.io/ChemFormatter/google.html. For development, see [ChemFormatter.GoogleAddOn](ChemFormatter.GoogleAddOn/README.md).

### Older versions

- VSTO add-in: uninstall the installed version in Windows Settings, and then download the installer of the older version from [Releases](https://github.com/k-ujihara/ChemFormatter/releases).
- Web add-in: choose the version in [Versions](https://k-ujihara.github.io/ChemFormatter/#versions) on the web page. You do not need to remove the installed version first.
- Google add-on: download `ChemFormatter-GoogleAddOn-<version>.zip` of the older version from [Releases](https://github.com/k-ujihara/ChemFormatter/releases), and replace the contents of the files in Apps Script.

## Build

Visual Studio 2022 or later with the "Office/SharePoint development" workload, the .NET SDK, and Node.js 22.18 or later are required.

```
powershell -ExecutionPolicy Bypass -File build.ps1
```

This runs the tests and creates the installers and the archive of the Google add-on in `artifacts`. The version is defined in `Version.cs`. The VSTO manifests are signed with a self-signed certificate created on the first build; use `-CertificateThumbprint` to sign them with your own. The installers themselves are not signed.

To release a new version, raise the version in `Version.cs` and merge it into `master`. The pull request to `master` runs `build.ps1` on GitHub without publishing anything, so check that it succeeds before merging. After the merge, `.github/workflows/release.yml` runs it again and publishes the files as a release on GitHub, with the list of changes. The notes can be edited there afterwards. The web add-in is [published](ChemFormatter.WebAddIn/README.md#deployment) at the same time.

For the structure of the code, see [Architecture](docs/ARCHITECTURE.md). For the algorithm that decides which part of a text gets which formatting, see [Formatting rules](docs/FORMATTING_RULES.md).

The web add-in is built separately. The Google add-on can also be built on its own. See [ChemFormatter.WebAddIn](ChemFormatter.WebAddIn/README.md) and [ChemFormatter.GoogleAddOn](ChemFormatter.GoogleAddOn/README.md).

## How to Use

Select text to format and click one of the buttons below in the ChemFormatter group on the Add-ins tab of the ribbon. In the web add-in, the buttons are on the ChemFormatter tab. In Google Docs, Google Sheets, and Google Slides, the commands are in a submenu of the Extensions menu and in the sidebar.

[Demo Movie for Microsoft Word at YouTube](https://youtu.be/-__dqdZxyFU)

![ChemFormatter in Microsoft Word](docs/chemformatter-word.png)

### <img src="ChemFormatter.Lib/Resources/RDigitChanger.png?raw=true" width="32" height="32" border="1" /> Change sub-digit style to subscript/superscript.

R1 ⇒ R<sub>1</sub> ⇒ R<sup>1</sup> ⇒ R1

R1-3 ⇒ R<sub>1-3</sub> ⇒ R<sup>1-3</sup> ⇒ R1-3

### <img src="ChemFormatter.Lib/Resources/ChemFormula.png?raw=true" width="32" height="32" border="1" /> Set style as chemical formula.

CH3OH ⇒ CH<sub>3</sub>OH

HC#CCH2OH ⇒ HC≡CCH<sub>2</sub>OH

(CH3)2CHOH ⇒ (CH<sub>3</sub>)<sub>2</sub>CHOH

t-BuOH ⇒ <i>t</i>-BuOH

### <img src="ChemFormatter.Lib/Resources/IonFormula.png?raw=true" width="32" height="32" border="1" /> Set style as chemical ion formula.

Na+ + Cl- → NaCl ⇒ Na<sup>+</sup> + Cl<sup>-</sup> → NaCl

Ca2+ + SO42- → CaSO4 ⇒ Ca<sup>2+</sup> + SO<sub>4</sub><sup>2-</sup> → CaSO<sub>4</sub>

NH4+ + NO3- → NH4NO3 ⇒ NH<sub>4</sub><sup>+</sup> + NO<sub>3</sub><sup>-</sup> → NH<sub>4</sub>NO<sub>3</sub>

One digit before the sign is read as a charge or as a number of atoms, whichever fits the usual valences: a charge in Fe<sup>3+</sup>, but a number of atoms in NO<sub>3</sub><sup>-</sup> and XeF<sub>5</sub><sup>+</sup>. In cations with a metal for which the valences do not decide, it is read as a charge, as in VO<sup>2+</sup>, except after a halogen or (OH) on a single metal, as in FeCl<sub>2</sub><sup>+</sup> and Fe(OH)<sub>2</sub><sup>+</sup>.

In the VSTO add-ins, Settings... on the ribbon can turn on a dialog that lists ions with another likely reading, such as N3-. It is off by default. The task pane of the web add-in and the sidebar of the Google add-on always show them.

A number such as 13 in 13CO2 is read as a mass number: <sup>13</sup>CO<sub>2</sub>. If you write 13CO2 for 13 molecules of CO<sub>2</sub>, turn on the setting that does not read isotopes. Chem Formula and Ion Formula then leave the 13 as it is: 13CO<sub>2</sub>. The setting is in Settings... on the ribbon of the VSTO add-ins, in the task pane of the web add-in, and in the sidebar of the Google add-on. It is off by default, and does not change Chem Name.

D and L of stereochemistry always become the Unicode small capitals ᴅ and ʟ, as in ʟ-Ala. Subscripts and superscripts are normally made with formatting. A setting changes them to Unicode characters, as in CH₃OH and SO₄²⁻. Turn it on in Settings... on the ribbon of the VSTO add-ins, in the task pane of the web add-in, or in the sidebar in Google Docs and Google Slides. Characters that do not exist in Unicode, such as the subscript D of [α]D, are still formatted. Cells in the web add-in for Excel and in Google Sheets always use Unicode characters, because a part of a cell cannot be made subscript there. In those Excel cells, italic and bold also become characters, as in 𝑡-BuOH. Characters that do not exist in Unicode stay normal in the cells. See [Limitations in Excel](ChemFormatter.WebAddIn/README.md#limitations-in-excel).

In the Google add-on, another setting in the sidebar does the same for italic and bold, as in 𝑡-BuOH. What has no such character, such as italic digits and periods, is still formatted. The NMR commands do not use it. In the other versions, and for text that is already formatted, use "Style as char".

Unicode characters, from this setting or from "Style as char", can look different from the text around them. If the current font does not have a character, the application shows it in another font, so its shape, size, or line height can differ.

These fonts have many of the characters. The first four come with the current versions of Windows or Office:

- **Calibri**: all subscripts, superscripts, and small capitals that ChemFormatter uses, except the newest ones (superscript S, ψ, and ω and subscript w, y, and z).
- **Times New Roman** and **Segoe UI**: the same as Calibri, except superscript q.
- **Cambria**: most subscripts and superscripts, and all the bold and italic characters such as 𝑡 and 𝟏𝐚, which the fonts above do not have.
- **[Catrinity](https://catrinity-font.de/)**: all the characters, including the newest ones. It is a free font that has to be installed separately (checked with version 2.260).

Arial has no subscript digits such as ₃, and Aptos and most Japanese fonts have only a part of the letters. Older versions of the fonts can have fewer characters.

### <img src="ChemFormatter.Lib/Resources/ChemName.png?raw=true" width="32" height="32" border="1" /> Set style as chemical name.

tert-butyldimethylsilane ⇒ <i>tert</i>-butyldimethylsilane

(E)-olefine ⇒ (<i>E</i>)-olefine

(2E,4Z)-hexa-2,4-diene ⇒ (2<i>E</i>,4<i>Z</i>)-hexa-2,4-diene

benzo[d]thiazole ⇒ benzo[<i>d</i>]thiazole

L-phenylalanine ⇒ ʟ-phenylalanine (the Unicode character ʟ in all applications)

acetone O-ethyl S-methyl monothioketal ⇒ acetone <i>O</i>-ethyl <i>S</i>-methyl monothioketal

dichloro(N,N,N',N'-tetramethylethylenediamine)zinc(II) ⇒ dichloro(<i>N</i>,<i>N</i>,<i>N</i>',<i>N</i>'-tetramethylethylenediamine)zinc(II)

### <img src="ChemFormatter.Lib/Resources/Journal.png?raw=true" width="32" height="32" border="1" /> Style journal references.

<i>J. Am. Chem. Soc.</i> <b>2017</b>, <i>123</i>, 1.

<i>J. Am. Chem. Soc.</i> <b>2017</b>, <i>123</i>, 1-10.

<i>J. Am. Chem. Soc.</i> <b>2017</b>, <i>123</i>(1), 1.

<i>J. Am. Chem. Soc.</i> <b>2017</b>, <i>123</i>(1), 1-10.

<i>Angew. Chem., Int. Ed.</i> <b>2018</b>, <i>57</i>, 2423.

<i>Proc. Natl. Acad. Sci. USA</i> <b>104</b>, 1234-1235 (2007).

<i>Proc. Natl. Acad. Sci. USA</i> <b>104</b>, 1234 (2007).

<i>Proc. Natl. Acad. Sci. USA</i> <b>104</b>(10), 1234-1235 (2007).

<i>Proc. Natl. Acad. Sci. USA</i> <b>104</b>, 1234–1235 (2007).

<i>Phys. Rev.</i>, vol. 134, pp. A635-A646, Dec. 1965.

<i>IEEE Trans. Electron. Devices</i>, vol. ED-11, pp. 34-39, Jan. 1959.

<i>IEEE Trans. Comp.</i>, vol. 46, pp. 695-701, June 1997.

<i>IEEE Transactions on Pattern Analysis and Machine Intelligence</i>, vol. 19, pp. 564-579, June 1997.

<i>Microelectronics Reliability</i>, vol. 33, no. 9, pp. 1387-1395, Dec. 1993.

<i>IEEE Transactions on Antennas and Propagation</i>, to be published.

### <img src="ChemFormatter.Lib/Resources/alphaD.png?raw=true" width="32" height="32" border="1" /> Format optical rotation.

[a]D +25.5 ⇒ [α]<sub>D</sub> +25.5

[a]D20 +25.5 ⇒ [α]<sub>D</sub><sup>20</sup> +25.5

[a]20D = +25.5 (c = 1.5, CHCl3) ⇒ [α]<sup>20</sup><sub>D</sub> = +25.5 (<i>c</i> = 1.5, CHCl<sub>3</sub>)

[a]D20 +25.5 (c 1.5) ⇒ [α]<sub>D</sub><sup>20</sup> +25.5 (<i>c</i> 1.5)

[a]D20 +25.5 (c 1.5, CHCl<sub>3</sub>) ⇒ [α]<sub>D</sub><sup>20</sup> +25.5 (<i>c</i> 1.5, CHCl<sub>3</sub>)

[a]D20 -25.5 (c 1.5, CHCl<sub>3</sub>) ⇒ [α]<sub>D</sub><sup>20</sup> -25.5 (<i>c</i> 1.5, CHCl<sub>3</sub>)

[a]D20 -25.5° (c 1.5, CHCl<sub>3</sub>) ⇒ [α]<sub>D</sub><sup>20</sup> -25.5° (<i>c</i> 1.5, CHCl<sub>3</sub>)

### <img src="ChemFormatter.Lib/Resources/StyleAsChar.png?raw=true" width="32" height="32" border="1" /> Convert subscript, superscript, small capital, bold, and italic characters to Unicode characters.

It is useful for formatting places that loses format information like cell reference in Excel.

<sup>13</sup>CHCl<sub>3</sub> ⇔ ¹³CHCl₃

CH<sub>3</sub>(CH<sub>2</sub>)<sub>n</sub>OH ⇔ CH₃(CH₂)ₙOH

Unicode does not have all letters. Superscripts exist for all lowercase Latin letters, all capitals except X, Y, and Z, and the Greek letters β, γ, δ, θ, φ, χ, ψ, and ω. Subscripts exist for the letters a, e, h to p, r to z, β, γ, ρ, φ, and χ. Other letters stay formatted. Superscript S, ψ, and ω and subscript w, y, and z were added to Unicode in 2025 and 2026, so most fonts do not have them yet, and show a box instead.

In Word, it also converts lowercase letters that are formatted as small capitals. Unicode small capitals are not changed back.

<small>L</small>-phenylalanine ⇒ ʟ-phenylalanine

Some Unicode characters take two UTF-16 code units, and some programs count them as two characters. A setting decides whether these are used. It is off by default, and is in the same place as the setting for Unicode characters described in [How to Use](#how-to-use). When it is on, superscript q, ψ, and ω are also used, and this command also converts Latin and Greek letters in bold, italic, or both, and bold digits. Digits have no italic form, so they stay italic by formatting. A search for normal letters may not find these characters, and some fonts do not have them.

*tert*-Bu ⇔ 𝑡𝑒𝑟𝑡-Bu

**12a** ⇔ 𝟏𝟐𝐚

***R*** ⇔ 𝑹

Another setting uses sans-serif characters, such as 𝘵𝘦𝘳𝘵, 𝟭𝟮𝗮, and 𝙍, which look better with fonts such as Arial. Unicode has no sans-serif italic Greek letters, so those are serif. Both kinds are changed back to formatting.


### <img src="ChemFormatter.Lib/Resources/NMRSpectrum.png?raw=true" width="32" height="32" border="1" /> Format NMR spectrum specification from tab separated table.

Only Microsoft Word and Google Docs are supported.

1.45&nbsp;<font color="gray">␉</font>&nbsp;1H

1.55&nbsp;<font color="gray">␉</font>&nbsp;3H&nbsp;<font color="gray">␉</font>&nbsp;d&nbsp;<font color="gray">␉</font>&nbsp;1.3

1.95&nbsp;<font color="gray">␉</font>&nbsp;1.4H&nbsp;<font color="gray">␉</font>&nbsp;t&nbsp;<font color="gray">␉</font>&nbsp;7.3, 2.3&nbsp;<font color="gray">␉</font>&nbsp;CH<sub>3</sub>

2.2-3.2&nbsp;<font color="gray">␉</font>&nbsp;15H&nbsp;<font color="gray">␉</font>&nbsp;m

&nbsp;↓&nbsp;↑

1.45 (1H, s), 1.55 (3H, d, <i>J</i> = 1.3 Hz), 1.95 (1.4H, dd, <i>J</i> = 7.3, 2.3 Hz, CH<sub>3</sub>), 2.2-3.2 (15H, m).

Many styles of running text in articles can be converted. See the [examples](docs/FORMATTING_RULES.md#spectra-that-are-read).

## License

Copyright © 2004-2027 Kazuya Ujihara

Released under the [MIT License](LICENSE).
