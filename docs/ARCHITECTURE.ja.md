# ChemFormatter のアーキテクチャー

ChemFormatter には 2 つの実装があります。Word、Excel、PowerPoint 用の 3 つの VSTO アドインとその共有ライブラリー、そして TypeScript で書いた Web アドインです。この文書は、コードを変更する人に向けて全体の構造を説明します。使い方は [README.ja.md](../README.ja.md) を参照してください。

「ビルドとインストーラー」までは VSTO アドインの説明です。Web アドインも基本の考え方は同じで、「[Web アドイン](#web-アドイン)」で説明します。

## 基本の考え方

書式を整える処理を、次の 2 段階に分けています。

1. **解析**: 文字列を調べ、「何文字目から何文字を下付きにする」といったコマンドの列を作ります。Office には依存しません。
2. **適用**: コマンドの列を、各 Office アプリケーションの API で文書に反映します。

3 つの VSTO アドインでは、化学の規則は共有ライブラリーに一度だけ書き、アプリケーションごとの違いは適用側に閉じ込めています。解析は文字列だけで動くため、Office がなくてもテストできます。

```mermaid
flowchart LR
    A["選択された文字列<br/>CH3OH"] --> B["正規化<br/>Utility.Normalize"]
    B --> C["解析<br/>ChemFormulaQuery.MakeCommand"]
    C --> D["コマンドの列<br/>SubscriptCommand(2, 1)"]
    D --> E["適用<br/>WordApplyer / Applyer"]
    E --> F["書式付きの文字列<br/>CH₃OH"]
```

## プロジェクトの構成

矢印は「依存する側 → 依存される側」を表します。

```mermaid
flowchart TB
    subgraph Host["Office アプリケーション"]
        W["Word"]
        X["Excel"]
        P["PowerPoint"]
    end
    subgraph AddIns["VSTO アドイン"]
        WA["ChemFormatter.WordAddIn"]
        XA["ChemFormatter.ExcelAddIn"]
        PA["ChemFormatter.PowerPointAddIn"]
    end
    Lib["ChemFormatter.Lib<br/>解析、コマンド、共通 UI、リソース"]
    Tests["ChemFormatter.LibTests<br/>MSTest"]

    WA -->|"Interop"| W
    XA -->|"Interop"| X
    PA -->|"Interop"| P
    WA --> Lib
    XA --> Lib
    PA --> Lib
    Tests --> Lib
```

| 場所 | 役割 |
|---|---|
| `ChemFormatter.Lib` | 解析、コマンドの定義、進捗、設定、About のダイアログ (WPF)、アイコン、翻訳 |
| `ChemFormatter.WordAddIn` など 3 つ | リボン、選択範囲の取得、コマンドの適用 |
| `ChemFormatter.LibTests` | 共有ライブラリーの単体テスト |
| `Installer/ChemFormatter.Msi` | MSI パッケージ (WiX) |
| `Installer/ChemFormatter.Setup` | 前提ランタイムも導入するセットアップ (WiX Burn) |
| `Ribbon.ttinclude` | 3 つのアドインで共有するリボンの T4 テンプレート |
| `Version.cs` | Web アドインも含めて、バージョンを定義する唯一の場所 |
| `ChemFormatter.WebAddIn` | Web アドイン (Office.js)。ソリューションには含まれません。 |

対象フレームワークは、Web アドインを除いてすべて .NET Framework 4.8.1 です。

## ボタンを押してから書式が付くまで

Word で「化学式」のボタンを押したときの流れです。

```mermaid
sequenceDiagram
    actor User as ユーザー
    participant R as Ribbon
    participant T as ThisAddIn
    participant D as ProgressDialog
    participant Q as ChemFormulaQuery
    participant A as WordApplyer
    participant W as Word

    User->>R: ボタンをクリック
    R->>T: ButtonChemFormular_Click
    T->>D: Execute(処理)
    Note over D: 処理は BackgroundWorker で実行
    D->>T: _Fire
    T->>W: Selection.Text を取得
    W-->>T: 文字列
    T->>T: Utility.Normalize
    T->>Q: MakeCommand(文字列)
    Q-->>T: コマンドの列
    T->>A: Apply(コマンドの列)
    loop コマンドごと
        A->>W: 範囲を選択して書式を設定
    end
    A->>W: 選択範囲を復元
    D-->>T: 完了
```

入り口は、どのアドインでも `ThisAddIn.Fire` です。解析関数を `Func<string, IEnumerable<PCommand>>` として受け取るので、ボタンごとの違いは渡す関数だけです。例外は NMR のボタンで、進捗ダイアログを使わず、解析と `WordApplyer` を直接呼びます。

## 解析

解析クラスの多くは静的な `MakeCommand(string)` を持ち、正規表現の名前付きグループの位置からコマンドを作ります。`NMRSpectrumQuery` だけは出力形式の設定を持つため、インスタンスとして使います。

| 機能 | クラス | 主な出力 |
|---|---|---|
| 添字の上下 | `RDigitQuery` | 標準、下付き、上付きの切り替え |
| 化学式 | `ChemFormulaQuery` | 下付き、接頭辞の斜体、D/L の小型大文字、`#` から `≡` への置換 |
| イオン式 | `IonFormulaQuery` | 下付き、電荷の上付き、`#` から `≡` への置換 |
| 化合物名 | `ChemNameQuery` | 接頭辞、立体表示、元素記号の斜体、D/L の小型大文字 |
| 文献 | `JournalReferenceQuery` | 誌名の斜体、年や巻の太字・斜体 (ACS、Nature、IEEE の各形式) |
| 旋光度 | `AlphaDQuery` | `a` から `α` への置換、下付き、上付き、斜体 |
| 文字への変換 | `StyleByCharQuery` | 上付き、下付き、小型大文字、太字と斜体 (設定がオンの場合) の書式と Unicode 文字の相互変換 |
| NMR | `NMRSpectrumQuery` | タブ区切りの表と文章形式の相互変換 |

最初の 4 つが使う正規表現は、`CommandFactory` にまとめています。

イオン式では、符号の前の 1 桁の数字があいまいです。Fe3+ では電荷ですが、NO3- では原子の数です。`SingleChargeIons` と、Web アドインの `src/core/ions.ts` が、電荷とした場合の価数をよくある価数と比べて決めます。

- 2 種類以上の元素からなる陰イオンでは、原子の数と解釈します。ZnCl3- を 3- と読むと、亜鉛が -2 価になってしまいます。例外は PO3F2- のようなイオンです。PO3F2 と - ではリンが +7 価になりますが、PO3F と 2- なら +5 価です。
- 陽イオンでは、XeF5+ のように 4 以上なら原子の数と解釈します。これほど電荷の大きい分子イオンはまずないためです。SCl3+ のように金属を含まなければ、2 と 3 も原子の数と解釈します。
- 金属を含む陽イオンの 2 と 3 は、価数では決まりません。[CrCl]2+ でも [CrCl2]+ でも、クロムは +3 価です。電荷と解釈し、警告の対象にします。
- Fe3+ のように元素が 1 つだけの場合と、EDTA4- のように化学式ではない略号の後では、電荷と解釈します。

N3- や Ag(NH3)2+ のようにこの規則で決まらないイオンは、両方のファイルの短い一覧に登録しています。一覧が一致することは、Web アドインのテストで確認しています。`ChemFormatter.LibTests/Ions.tsv` はイオンと正しい結果の一覧で、両方の版のテストが読みます。イオンの読み方を直すときは、まずこのファイルに追加します。

C17H17N2O3+ のように C と H で始まり非金属の元素で終わる分子式では、最後の数字を原子の数と解釈します。C4H4O62- のように、2 桁の数字を原子の数と電荷に分けて読める場合は、最後の桁を電荷と解釈します。C20H22+ のような炭化水素は例外で、水素の数が 2 × 炭素数 + 3 以下なら、すべての桁を原子の数と解釈します。C12H82+ はこれを超えるので、C12H8 と 2+ です。

角かっこの中で、すぐ後ろに文字か数字が続く符号は、電荷と解釈しません。[M-H]- では、最後の符号だけが上付きになります。

Web アドインの作業ウィンドウと Google アドオンのサイドバーは、N3- のように別の読み方もありそうなイオンと、BF4– のように電荷の位置にあるダッシュについて警告します。VSTO アドインは、設定のダイアログ (リボンの「設定...」) でオンにしている場合だけ、「イオン式」の実行後に同じ警告をダイアログで表示します。既定はオフです。規則は `src/core/ambiguity.ts` と `AmbiguousIon.cs` にあります。設定は `UserSettings` がレジストリの `HKEY_CURRENT_USER\Software\ChemFormatter` に保存するので、Word、Excel、PowerPoint で共通です。

### 正規化と文字の位置

`Utility.Normalize` は、全角英数字などを対応する文字に置き換え、解析しやすくします。必ず **1 文字を 1 文字に** 変換するので、解析で得た位置を元の文書にそのまま使えます。文字数が変わる変換を加えると、書式の付く場所がずれます。

マイナス、ハイフン、ダッシュは区別します。マイナス記号 (U+2212) は電荷と負の符号だけに解釈します。ハイフン (U+2010、U+2011) は *t*-Bu のようなつなぎか範囲に解釈します。en ダッシュ (U+2013) は数字の範囲だけに解釈します。L–L や d–f は接頭辞ではないためです。例外は *cis*–*trans*、*syn*–*anti*、*endo*–*exo* の組です。キーボードのハイフンマイナス (U+002D) はこのすべてに使われるので、どれにも解釈します。規則では `-` と書かず、`Utility.Minus`、`Utility.Hyphen`、`Utility.Range` (Web アドインでは `MINUS`、`HYPHEN`、`RANGE`) を使います。

「文字への変換」だけは、Unicode の文字そのものを扱うため正規化しません。

## コマンド

解析側と適用側をつなぐ契約です。どちらの側も、互いを直接は知りません。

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

図は代表的なものだけです。全体は次の 3 種類に分かれます。

- **書式**: `ItalicCommand`、`BoldCommand`、`SmallCapitalCommand`、`SubscriptCommand`、`SuperscriptCommand`、`ChangeScriptCommand`
- **文字の置換と変換**: `ReplaceStringCommand`、`CharacterCommand`、`StyleByCharCommand`、`UnstyleByCharCommand`
- **編集操作**: `ChangeSelectionCommand`、`MoveToCommand`、`TypeTextCommand`、`TypeParagraphCommand`、`TypeBackspaceCommand`、`CopyAndPasteCommand`、`FontResetCommand`、`EnableItalicCommand`

位置は、選択された文字列の先頭を 0 とします。文書上の位置への換算は適用側の仕事です。

`ChangeScriptCommand` や `StyleByCharCommand` の結果は、現在の書式によって変わります。解析側は書式を知らないため、判断は適用側で行います。

NMR 以外のコマンドは、通常は文字列の長さを変えません。例外は「文字でスタイル」で、𝑡 のような数学用の太字や斜体の文字は UTF-16 で 2 単位になります。そのため `StyleByCharQuery` は、残りのコマンドの位置がずれないように、文字列の末尾から順にコマンドを返します。また、Word はこの文字のフォントを Cambria Math に変えるので、Word 用アドインは元のフォントを設定し直します。

### 書式の代わりに Unicode の文字を使う

Unicode の文字を使う設定がオンのときは、解析と適用の間で `CharacterFormatting` (TypeScript では `src/core/unicode.ts`) がコマンドを変換します。下付き、上付き、小型大文字のコマンドを `CharacterCommand` に置き換えます。このコマンドは、₃ のような文字を入れて、下付きや上付きの書式を外します。下付きの D のように Unicode にない文字では、元のコマンドを残します。解析の規則は、この設定を知りません。「文字でスタイル」と NMR には使いません。

既定は書式です。設定の保存先は、`UserSettings` がレジストリ、Web アドインが `localStorage`、Google アドオンがスクリプトのユーザー プロパティです。Web アドインの Excel のセルと Google スプレッドシートでは、いつも文字を使います。VSTO アドインの Excel では、設定がオンのとき、数式と数値のセルを飛ばします。文字列の一部を置き換えられないためです。

## アプリケーションごとの違い

| | Word | Excel | PowerPoint |
|---|---|---|---|
| 適用クラス | `WordApplyer` | `Applyer` | `Applyer` |
| 操作の対象 | `Selection` | セルまたは図形の `Characters` | `TextRange.Characters` |
| 対応する選択 | 文字列、表の列、図形 | セル、図形、グラフのタイトル | 文字列 |
| 小型大文字 | `SmallCaps` を設定して小文字に変換 | 文字サイズを 0.8 倍 | 文字サイズを 0.8 倍 |
| 進捗ダイアログ | あり (NMR を除く) | あり | なし |
| NMR | 対応 | 非対応 | 非対応 |

NMR が Word 専用なのは、改行の入力やコピーと貼り付けなどの編集操作を必要とするためです。Excel と PowerPoint の `Applyer` は、これらのコマンドを受け取ると `ApplicationException` を投げます。

## NMR スペクトル

表と文章のどちらが選択されたかは、解析を順に試して判断します。どちらにも一致しなければ何もしません。

```mermaid
flowchart TD
    S["選択された文字列"] --> T{"タブ区切りの表として<br/>すべての行を解析できるか"}
    T -->|"はい"| U["文章形式を作るコマンド"]
    T -->|"いいえ"| V{"文章形式として<br/>すべてのピークを解析できるか"}
    V -->|"はい"| X["表を作るコマンド"]
    V -->|"いいえ"| Z["何もしない"]
```

変換結果は元の文字列の後ろに書き足し、最後に元の文字列を消します。コメント部分は、書式を保つために元の場所からコピーします。

出力の順序と *J* の斜体の有無は `NMRFormat` で選びます。Word アドインは選んだ形式を、文書のカスタムプロパティ `NMR Format` に保存し、文書を開いたときに読み込みます。既定の形式のままで、プロパティもない文書には書き込みません。

## リボンと翻訳

リボンのコードは T4 テンプレートから生成します。

```mermaid
flowchart LR
    I["Ribbon.ttinclude<br/>共通のボタン定義"] --> T["各アドインの Ribbon.tt<br/>使うボタンを選ぶ"]
    T --> C["各アドインの Ribbon.cs<br/>生成されたコード"]
```

`Ribbon.cs` は直接編集せず、テンプレートを変更して再生成してください。Word アドインの `AutoCorrectSaver.cs` も同じく生成したコードです。

表示する文字列は `ChemFormatter.Lib/Properties/Resources*.resx` にあり、英語が既定で、日本語とイタリア語の翻訳があります。アドインは起動時に Office の表示言語を調べて `CommonResourceManager.Culture` に設定します。翻訳のない項目は英語で表示します。日本語の訳がそろっていることは、テストで確認しています。

## ビルドとインストーラー

`build.ps1` が、ビルドからインストーラーの作成までを行います。

```mermaid
flowchart TD
    V["Version.cs"] --> B
    V --> M
    B["MSBuild<br/>ライブラリーとアドイン"] --> T["dotnet test<br/>ChemFormatter.LibTests"]
    T --> M["ChemFormatter.Msi<br/>ChemFormatter-バージョン.msi"]
    M --> S["ChemFormatter.Setup<br/>ChemFormatterSetup-バージョン.exe"]
    M --> A["artifacts"]
    S --> A
    H["SHA256SUMS.txt"] --> A
```

- アドインのビルドには、Visual Studio の MSBuild が必要です。VSTO のビルドタスクは .NET SDK に含まれていません。
- VSTO マニフェストには署名が必要です。証明書を指定しなければ、`Directory.Build.targets` が最初のビルドで自己署名の鍵を作ります。鍵はリポジトリーに含めません。
- 通常の VSTO のビルドは、アドインを現在のユーザーに登録します。`build.ps1` は `RegisterAddIn=false` を渡して、これを止めます。

セットアップは、次の順に導入します。ランタイムは、ない場合にだけ Microsoft からダウンロードします。

```mermaid
flowchart LR
    N[".NET Framework 4.8.1"] --> O["VSTO ランタイム"] --> P["ChemFormatter の MSI"]
    P --> F["Program Files の<br/>ChemFormatter フォルダー"]
    P --> G["HKLM の Office アドイン登録<br/>64 ビットと 32 ビットの両方"]
```

MSI は、64 ビット版と 32 ビット版のどちらの Office からも見えるように、両方のレジストリービューに登録します。

## Web アドイン

`ChemFormatter.WebAddIn` は、Windows、Mac、Web 版の Office で動きます。Office が読み込む Web ページなので、`ChemFormatter.Lib` は使えません。解析と適用の 2 段階に分ける構造はそのままに、TypeScript に移植しています。

```mermaid
flowchart LR
    subgraph Office["Office"]
        R["リボン"]
        T["作業ウィンドウ"]
    end
    R --> C["commands.ts"]
    T --> P["taskpane.ts"]
    C --> D["run.ts<br/>アプリケーションを選ぶ"]
    P --> D
    D --> K["src/core<br/>解析"]
    D --> H["src/hosts<br/>word.ts、excel.ts、powerpoint.ts"]
    H -->|"Office.js"| O["文書"]
```

| | VSTO アドイン | Web アドイン |
|---|---|---|
| 解析 | `ChemFormatter.Lib` | `src/core` |
| コマンド | `PCommand` の派生クラス | 共用体型の `Command` |
| 適用 | `WordApplyer`、`Applyer` | `src/hosts` |
| リボン | T4 テンプレート | `scripts/manifest.mjs` で作る `manifest.xml` |
| 配布 | MSI とセットアップ | GitHub Pages |

両者で共有しているのは、`Version.cs`、`Resources*.resx` のボタンの表示名、アイコンの元の画像だけです。**解析の規則は 2 か所に書かれている**ので、変更するときは両方を直してください。両方が同じ結果になることは、下で説明する共通のテストファイルで確かめています。NMR の書式は同じ文書プロパティに保存するため、同じ文書で両方を使えます。

### 両方の版が同じ結果になることの確認

C# のテスト (`ChemFormatter.LibTests`) と TypeScript のテスト (`ChemFormatter.WebAddIn/tests/core.test.ts`) は、同じファイルを読みます。各行に、入力と正しい結果が書かれています。片方の版だけの変更が、このファイルにある入力の結果を変えると、テストが失敗します。

| `ChemFormatter.LibTests` のファイル | 内容 |
|---|---|
| `Formatting.tsv` | 化学式、イオン式、化合物名、文献、比旋光度。書式は `<sub>` などのタグで書く |
| `Ions.tsv` | イオン 1 つずつと、Unicode 文字で書いた結果 |

規則を変えるときは、まずこのどちらかに行を追加してから、両方の版を直します。ほかの機能は対象外です。NMR データ、添え字の切り替え、書式と Unicode 文字の変換、イオンの警告は、それぞれの版に別のテストがあります。Google アドオンは TypeScript のコードをそのまま使います。

### 適用の違い

- **Word**: Office.js では、文字の位置を番号で指定できません。`word-text.ts` は文字を検索し、同じ順番で現れたものを使います。出現回数が合わないときは、書式を付けずに中止します。解析は段落ごとに行います。
- **Excel**: Office.js では、セル内の一部だけに書式を付けられません。`src/core/unicode.ts` が、下付き、上付き、小型大文字を Unicode の文字に置き換えます。セルでは斜体と太字を設定しません。
- **PowerPoint**: VSTO アドインと同じく、`getSubstring` で位置を指定します。
- **NMR**: `src/core/nmr.ts` は、編集操作のコマンドの列ではなく、変換後の文字列と、書式ごとコピーする部分の位置を返します。
- **メッセージ**: リボンのボタンで書式を設定できなかったとき、作業ウィンドウの設定をオンにしている場合だけ、理由をダイアログで表示します。初期値はオフです。`src/settings.ts` が、作業ウィンドウとリボンのボタンのページで共有する `localStorage` に設定を保存します。

### 公開

```mermaid
flowchart LR
    M["master へのマージ"] --> A["GitHub Actions<br/>型チェック、テスト"]
    A --> Q{"Version.cs の<br/>バージョンは新しいか"}
    Q -->|"はい"| N["ビルドして、バージョンの<br/>フォルダーを追加"]
    Q -->|"いいえ"| L["ダウンロードの<br/>ページだけを更新"]
    N --> B["gh-pages ブランチ<br/>全バージョン"]
    L --> B
    B --> G["GitHub Pages"]
```

バージョンごとに `https://k-ujihara.github.io/ChemFormatter/4.0.0/` のような別の URL があり、公開したファイルは、手動でワークフローを実行して置き換えない限り変わりません。`manifest.xml` は、ボタンと、あるバージョンのページの URL を Office に伝えます。そのため、インストール済みのアドインは、利用者がもう一度インストールするまで同じバージョンのまま動きます。Microsoft から読み込む Office.js 本体だけは、別に更新されます。

`gh-pages` ブランチには、すべてのバージョンのファイルを保管しています。削除すると、次に公開したときに、古いバージョンのアドインが動かなくなります。開発とインストールの方法は [ChemFormatter.WebAddIn](../ChemFormatter.WebAddIn/README.ja.md) を参照してください。

## 機能を追加するとき

1. `ChemFormatter.Lib` に、`MakeCommand` を持つ解析クラスを追加します。
2. `ChemFormatter.LibTests` にテストを追加します。Web アドインにも同じ機能があれば、入力と正しい結果を `Formatting.tsv` に追加し、このファイルを読む両方の版のテストに機能を加えます。
3. 既存のコマンドで足りなければ `PCommand.cs` に追加し、3 つの適用クラスすべてに処理を書きます。適用クラスは知らないコマンドを無視するので、書き忘れてもエラーになりません。
4. アイコンを `ChemFormatter.Lib/Resources` に、文字列を `Resources.resx` と `Resources.ja.resx` に追加し、`CommonResourceManager` から参照できるようにします。
5. `Ribbon.ttinclude` と各 `Ribbon.tt` にボタンを追加し、`Ribbon.cs` を再生成します。
6. 各 `ThisAddIn.cs` にクリック時の処理を追加し、`Fire` に解析関数を渡します。
7. Web アドインでは、解析を `src/core/analyzers.ts` に移植して `src/core/features.ts` に登録し、`scripts/manifest.mjs` と `static/taskpane.html` にボタンを追加します。アイコンは `scripts/New-Icons.ps1` に追加して実行します。利用者が新しい機能を使えるのは、`Version.cs` のバージョンを上げて公開し、利用者がアドインを入れ直した後です。

VSTO アドインの適用クラスとリボンには自動テストがなく、Web アドインのテストは模擬オブジェクトを使っています。実際の Office で動作を確認してください。
