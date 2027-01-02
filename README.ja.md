# ChemFormatter

[English](README.md) | 日本語

ChemFormatter は、化学式や化合物名などの書式を整える、Microsoft Word、Excel、PowerPoint と、Google ドキュメント、スプレッドシート、スライド用のアドインです。次の 3 種類があります。

| | VSTO アドイン | Web アドイン | Google アドオン |
|---|---|---|---|
| アプリケーション | Word、Excel、PowerPoint | Word、Excel、PowerPoint | Google ドキュメント、スプレッドシート、スライド |
| 動作環境 | Windows | Windows、Mac、Web 版の Office | Web ブラウザー |
| セルの下付き・上付き | 書式を設定 | CH₃OH のような Unicode の文字に置き換え | CH₃OH のような Unicode の文字に置き換え |
| セルの斜体・太字 | 対応 | 非対応 | 対応 |
| 文字でスタイル | Word、Excel、PowerPoint | Word、PowerPoint | Google ドキュメント、スライド |
| NMR のコマンド | Word | Word | Google ドキュメント |
| インストール | [インストーラー](#vsto-アドイン) | [Web ページ](https://k-ujihara.github.io/ChemFormatter/) | [Web ページ](https://k-ujihara.github.io/ChemFormatter/google.html) |

Windows の Microsoft Office では、VSTO アドインをお勧めします。

## インストール

### VSTO アドイン

64 ビット版の Windows 10 バージョン 20H2 以降、Windows 11、または Windows Server 2022 以降と、デスクトップ版の Microsoft Office (64 ビット版または 32 ビット版) が必要です。Windows 10 LTSC 2019 や Windows Server 2019 などの古い Windows と、32 ビット版の Windows には対応していません。

- https://github.com/k-ujihara/ChemFormatter/releases から `ChemFormatterSetup-<version>.exe` をダウンロードします。
- Word、Excel、PowerPoint を終了してから実行します。

.NET Framework 4.8.1 と Visual Studio 2010 Tools for Office Runtime がない場合は、Microsoft のサイトからダウンロードしてインストールします。すべてのユーザー用にインストールした ChemFormatter 3.0.x は、新しいバージョンに置き換わります。「このユーザーのみ」でインストールした場合は、先にアンインストールしてください。

管理者が一括で配布する場合は、`ChemFormatter-<version>.msi` を使います。上記の 2 つのランタイムを、あらかじめインストールしておく必要があります。インストールするアドインは `ADDLOCAL` で選べます。

```
msiexec /i ChemFormatter-<version>.msi /qn ADDLOCAL=Main,Word,Excel
```

### Web アドイン

https://k-ujihara.github.io/ChemFormatter/ を開き、お使いの環境の手順に従ってください。VSTO アドインとの違いと開発方法は、[ChemFormatter.WebAddIn](ChemFormatter.WebAddIn/README.ja.md) を参照してください。

### Google アドオン

Google Workspace Marketplace ではまだ公開していません。現在は、[Releases](https://github.com/k-ujihara/ChemFormatter/releases) から `ChemFormatter-GoogleAddOn-<version>.zip` をダウンロードし、中のコードを、ドキュメント、スプレッドシート、プレゼンテーションの Apps Script に貼り付けて追加します。このファイルがあるのは 4.1.0 からです。手順と 3 つのアプリケーションでの違いは、https://k-ujihara.github.io/ChemFormatter/google.html (英語) を参照してください。日本語の手順と開発方法は、[ChemFormatter.GoogleAddOn](ChemFormatter.GoogleAddOn/README.ja.md) を参照してください。

### 古いバージョン

- VSTO アドイン: Windows の「設定」でインストール済みのバージョンをアンインストールしてから、[Releases](https://github.com/k-ujihara/ChemFormatter/releases) で古いバージョンのインストーラーをダウンロードします。
- Web アドイン: Web ページの [Versions](https://k-ujihara.github.io/ChemFormatter/#versions) でバージョンを選びます。インストール済みのバージョンを先に外す必要はありません。
- Google アドオン: [Releases](https://github.com/k-ujihara/ChemFormatter/releases) で古いバージョンの `ChemFormatter-GoogleAddOn-<version>.zip` をダウンロードし、Apps Script のファイルの内容を置き換えます。

## ビルド

Visual Studio 2022 以降 (「Office/SharePoint 開発」ワークロードを含む)、.NET SDK、Node.js 22.18 以降が必要です。

```
powershell -ExecutionPolicy Bypass -File build.ps1
```

テストを実行し、`artifacts` にインストーラーと Google アドオンのアーカイブを作成します。バージョンは `Version.cs` で定義しています。VSTO マニフェストには、最初のビルドで作成する自己署名証明書で署名します。自分の証明書を使うには `-CertificateThumbprint` を指定します。インストーラー自体には署名しません。

新しいバージョンをリリースするには、`Version.cs` のバージョンを上げて `master` にマージします。`master` へのプルリクエストでは、GitHub 上で `build.ps1` だけを実行し、公開はしません。成功したことを確認してからマージしてください。マージすると、`.github/workflows/release.yml` がもう一度実行し、できたファイルと変更の一覧を GitHub のリリースとして公開します。説明文は、公開した後でも編集できます。同時に、Web アドインも[公開](ChemFormatter.WebAddIn/README.ja.md#配布)します。

コードの構造は[アーキテクチャーの説明](docs/ARCHITECTURE.ja.md)を、どの部分にどの書式を付けるかを決めるアルゴリズムは[書式の規則](docs/FORMATTING_RULES.ja.md)を参照してください。

Web アドインは別にビルドします。Google アドオンだけをビルドすることもできます。[ChemFormatter.WebAddIn](ChemFormatter.WebAddIn/README.ja.md) と [ChemFormatter.GoogleAddOn](ChemFormatter.GoogleAddOn/README.ja.md) を参照してください。

## 使い方

書式を整える文字列を選択し、リボンの「アドイン」タブにある ChemFormatter グループのボタンをクリックします。Web アドインでは、ボタンは「ChemFormatter」タブにあります。Google ドキュメント、スプレッドシート、スライドでは、「拡張機能」メニューのサブメニューとサイドバーから使います。

[Microsoft Word でのデモ動画 (YouTube)](https://youtu.be/-__dqdZxyFU)

![Microsoft Word での ChemFormatter](docs/chemformatter-word.png)

### <img src="ChemFormatter.Lib/Resources/RDigitChanger.png?raw=true" width="32" height="32" border="1" /> 添字の上下: 数字を下付き・上付きに切り替える

R1 ⇒ R<sub>1</sub> ⇒ R<sup>1</sup> ⇒ R1

R1-3 ⇒ R<sub>1-3</sub> ⇒ R<sup>1-3</sup> ⇒ R1-3

### <img src="ChemFormatter.Lib/Resources/ChemFormula.png?raw=true" width="32" height="32" border="1" /> 化学式: 化学式の書式にする

CH3OH ⇒ CH<sub>3</sub>OH

HC#CCH2OH ⇒ HC≡CCH<sub>2</sub>OH

(CH3)2CHOH ⇒ (CH<sub>3</sub>)<sub>2</sub>CHOH

t-BuOH ⇒ <i>t</i>-BuOH

### <img src="ChemFormatter.Lib/Resources/IonFormula.png?raw=true" width="32" height="32" border="1" /> イオン式: イオン式の書式にする

Na+ + Cl- → NaCl ⇒ Na<sup>+</sup> + Cl<sup>-</sup> → NaCl

Ca2+ + SO42- → CaSO4 ⇒ Ca<sup>2+</sup> + SO<sub>4</sub><sup>2-</sup> → CaSO<sub>4</sub>

NH4+ + NO3- → NH4NO3 ⇒ NH<sub>4</sub><sup>+</sup> + NO<sub>3</sub><sup>-</sup> → NH<sub>4</sub>NO<sub>3</sub>

符号の前の 1 桁の数字は、よくある価数と合うように、電荷か原子の数と解釈します。Fe<sup>3+</sup> では電荷、NO<sub>3</sub><sup>-</sup> や XeF<sub>5</sub><sup>+</sup> では原子の数です。金属を含む陽イオンで、価数では決まらないものは、VO<sup>2+</sup> のように電荷と解釈します。ただし、FeCl<sub>2</sub><sup>+</sup> や Fe(OH)<sub>2</sub><sup>+</sup> のように、金属 1 個にハロゲンか (OH) が付いた形では原子の数とします。

VSTO アドインでは、リボンの「設定...」で、N3- のように別の読み方もありそうなイオンをダイアログで知らせるようにできます。既定では知らせません。Web アドインの作業ウィンドウと Google アドオンのサイドバーでは、いつも表示します。

13CO2 の 13 のような数字は質量数と解釈し、<sup>13</sup>CO<sub>2</sub> とします。13CO2 を 13 個の CO<sub>2</sub> の意味で書く場合は、同位体を認識しない設定をオンにします。「化学式」と「イオン式」が 13 をそのまま残し、13CO<sub>2</sub> とします。設定は、VSTO アドインではリボンの「設定...」、Web アドインでは作業ウィンドウ、Google アドオンではサイドバーにあります。既定はオフで、「化合物名」の動作は変わりません。

立体化学の D と L は、ʟ-Ala のように、いつも Unicode の小型大文字 ᴅ と ʟ に置き換えます。下付きと上付きは、通常は書式で表します。設定を変えると、CH₃OH、SO₄²⁻ のように Unicode の文字を使います。VSTO アドインではリボンの「設定...」、Web アドインでは作業ウィンドウ、Google ドキュメントと Google スライドではサイドバーで切り替えます。[α]D の下付きの D のように Unicode にない文字は、この設定でも書式で表します。Web アドインの Excel のセルと Google スプレッドシートでは、セル内の一部を下付きにできないので、いつも Unicode の文字を使います。この Excel のセルでは、斜体と太字も 𝑡-BuOH のように文字にします。これらのセルでは、Unicode にない文字は通常の文字のままです。[Excel での制限](ChemFormatter.WebAddIn/README.ja.md#excel-での制限)を参照してください。

Google アドオンでは、サイドバーの別の設定で、斜体と太字も 𝑡-BuOH のように Unicode の文字にできます。斜体の数字やピリオドのように Unicode にない文字は、この設定でも書式で表します。NMR のコマンドには使いません。ほかの版や、すでに書式が付いている文字列では、「文字でスタイル」を使ってください。

この設定や「文字でスタイル」で使う Unicode の文字は、周りの文字と書式が異なるように見えることがあります。使用中のフォントにその文字がないと、アプリがほかのフォントで表示するため、字形、大きさ、行の高さなどが変わるからです。

次のフォントは多くの文字に対応しています。Catrinity 以外は、現在の Windows か Office に付属しています。

- **Calibri**: ChemFormatter が使う下付き、上付き、小型大文字のうち、新しい文字 (上付きの S、ψ、ω と下付きの w、y、z) 以外のすべて。
- **Times New Roman** と **Segoe UI**: Calibri と同じ。ただし上付きの q はありません。
- **Cambria**: 下付きと上付きの大半と、上の 3 つにはない 𝑡 や 𝟏𝐚 のような太字と斜体の文字のすべて。
- **[Catrinity](https://catrinity-font.de/)**: 新しい文字も含めて、すべての文字。別にインストールが必要な無料のフォントです (バージョン 2.260 で確認)。

Arial には ₃ のような下付きの数字がなく、Aptos と多くの日本語フォントには一部の英字しかありません。古い版のフォントでは、対応する文字が少ないことがあります。

### <img src="ChemFormatter.Lib/Resources/ChemName.png?raw=true" width="32" height="32" border="1" /> 化合物名: 化合物名の書式にする

tert-butyldimethylsilane ⇒ <i>tert</i>-butyldimethylsilane

(E)-olefine ⇒ (<i>E</i>)-olefine

(2E,4Z)-hexa-2,4-diene ⇒ (2<i>E</i>,4<i>Z</i>)-hexa-2,4-diene

benzo[d]thiazole ⇒ benzo[<i>d</i>]thiazole

L-phenylalanine ⇒ ʟ-phenylalanine (どのアプリでも Unicode の文字 ʟ)

acetone O-ethyl S-methyl monothioketal ⇒ acetone <i>O</i>-ethyl <i>S</i>-methyl monothioketal

dichloro(N,N,N',N'-tetramethylethylenediamine)zinc(II) ⇒ dichloro(<i>N</i>,<i>N</i>,<i>N</i>',<i>N</i>'-tetramethylethylenediamine)zinc(II)

### <img src="ChemFormatter.Lib/Resources/Journal.png?raw=true" width="32" height="32" border="1" /> 文献引用: 引用文献の書式にする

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

### <img src="ChemFormatter.Lib/Resources/alphaD.png?raw=true" width="32" height="32" border="1" /> 比旋光度: 比旋光度の書式にする

[a]D +25.5 ⇒ [α]<sub>D</sub> +25.5

[a]D20 +25.5 ⇒ [α]<sub>D</sub><sup>20</sup> +25.5

[a]20D = +25.5 (c = 1.5, CHCl3) ⇒ [α]<sup>20</sup><sub>D</sub> = +25.5 (<i>c</i> = 1.5, CHCl<sub>3</sub>)

[a]D20 +25.5 (c 1.5) ⇒ [α]<sub>D</sub><sup>20</sup> +25.5 (<i>c</i> 1.5)

[a]D20 +25.5 (c 1.5, CHCl<sub>3</sub>) ⇒ [α]<sub>D</sub><sup>20</sup> +25.5 (<i>c</i> 1.5, CHCl<sub>3</sub>)

[a]D20 -25.5 (c 1.5, CHCl<sub>3</sub>) ⇒ [α]<sub>D</sub><sup>20</sup> -25.5 (<i>c</i> 1.5, CHCl<sub>3</sub>)

[a]D20 -25.5° (c 1.5, CHCl<sub>3</sub>) ⇒ [α]<sub>D</sub><sup>20</sup> -25.5° (<i>c</i> 1.5, CHCl<sub>3</sub>)

### <img src="ChemFormatter.Lib/Resources/StyleAsChar.png?raw=true" width="32" height="32" border="1" /> 文字でスタイル: 下付き、上付き、小型大文字、太字、斜体の文字を Unicode の文字に変換する

Excel のセル参照のように、書式情報が失われる場所で役立ちます。

<sup>13</sup>CHCl<sub>3</sub> ⇔ ¹³CHCl₃

CH<sub>3</sub>(CH<sub>2</sub>)<sub>n</sub>OH ⇔ CH₃(CH₂)ₙOH

Unicode にはすべての文字がそろっているわけではありません。上付きは、英小文字のすべて、X、Y、Z 以外の英大文字、ギリシャ文字の β、γ、δ、θ、φ、χ、ψ、ω にあります。下付きは、a、e、h から p、r から z と、β、γ、ρ、φ、χ にあります。ほかの文字は書式のまま残します。上付きの S、ψ、ω と下付きの w、y、z は 2025 年と 2026 年に Unicode に加わったので、ほとんどのフォントにまだなく、四角で表示されることがあります。

Word では、小型大文字の書式が付いた小文字も変換します。Unicode の小型大文字は、書式に戻しません。

<small>L</small>-phenylalanine ⇒ ʟ-phenylalanine

Unicode の文字には、UTF-16 で 2 文字分になり、ソフトウェアによっては 2 文字と数えられるものがあります。これらを使うかどうかは設定で選べます。既定はオフで、Unicode の文字を使う設定と同じ場所にあります。オンにすると、上付きの q、ψ、ω も使い、この機能で、太字、斜体、太字の斜体にした英字とギリシャ文字と、太字の数字も変換します。数字には斜体の文字がないので、斜体は書式のまま残します。変換した文字は、通常の文字で検索しても見つからないことや、フォントに含まれていないことがあります。

*tert*-Bu ⇔ 𝑡𝑒𝑟𝑡-Bu

**12a** ⇔ 𝟏𝟐𝐚

***R*** ⇔ 𝑹

別の設定で、𝘵𝘦𝘳𝘵、𝟭𝟮𝗮、𝙍 のようなサンセリフ体の文字も選べます。Arial やゴシック体のフォントになじみます。斜体だけのギリシャ文字は Unicode にサンセリフ体がないので、セリフ体を使います。書式に戻すときは、どちらの文字も変換します。


### <img src="ChemFormatter.Lib/Resources/NMRSpectrum.png?raw=true" width="32" height="32" border="1" /> NMR書式設定: タブ区切りの表から NMR スペクトルの記述を作る

Microsoft Word と Google ドキュメントでのみ使えます。

1.45&nbsp;<font color="gray">␉</font>&nbsp;1H

1.55&nbsp;<font color="gray">␉</font>&nbsp;3H&nbsp;<font color="gray">␉</font>&nbsp;d&nbsp;<font color="gray">␉</font>&nbsp;1.3

1.95&nbsp;<font color="gray">␉</font>&nbsp;1.4H&nbsp;<font color="gray">␉</font>&nbsp;t&nbsp;<font color="gray">␉</font>&nbsp;7.3, 2.3&nbsp;<font color="gray">␉</font>&nbsp;CH<sub>3</sub>

2.2-3.2&nbsp;<font color="gray">␉</font>&nbsp;15H&nbsp;<font color="gray">␉</font>&nbsp;m

&nbsp;↓&nbsp;↑

1.45 (1H, s), 1.55 (3H, d, <i>J</i> = 1.3 Hz), 1.95 (1.4H, dd, <i>J</i> = 7.3, 2.3 Hz, CH<sub>3</sub>), 2.2-3.2 (15H, m).

論文で使われるさまざまな書き方の文章を変換できます。[例](docs/FORMATTING_RULES.ja.md#読み取れるスペクトルの書き方)を見てください。

## ライセンス

Copyright © 2004-2027 Kazuya Ujihara

[MIT License](LICENSE) で公開しています。
