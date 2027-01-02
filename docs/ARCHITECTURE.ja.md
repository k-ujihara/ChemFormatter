# ChemFormatter のアーキテクチャー

ChemFormatter には 3 つの版があります。Word、Excel、PowerPoint 用の 3 つの VSTO アドインとその共有ライブラリー、同じアプリケーション用の Web アドイン、そして Google ドキュメント、スプレッドシート、スライド用の Google アドオンです。Web アドインと Google アドオンは TypeScript で書かれ、解析のコードを共有しています。そのため、解析の実装は C# と TypeScript の 2 つです。この文書は、コードを変更する人に向けて全体の構造を説明します。使い方は [README.ja.md](../README.ja.md) を参照してください。

「ビルドとインストーラー」までは VSTO アドインの説明です。ほかの 2 つも基本の考え方は同じで、「[Web アドイン](#web-アドイン)」と「[Google アドオン](#google-アドオン)」で説明します。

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
| `ChemFormatter.GoogleAddOn` | Google アドオン (Apps Script)。ソリューションには含まれません。 |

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

最初の 4 つが使う正規表現は、`CommandFactory` にまとめています。すべての機能の規則は、例と一緒に [FORMATTING_RULES.ja.md](FORMATTING_RULES.ja.md) で説明しています。

イオン式では、符号の前の数字が、Fe3+ のような電荷の場合と、NO3- のような原子の数の場合があります。`SingleChargeIons` と、Web アドインの `src/core/ions.ts` が、[イオン式](FORMATTING_RULES.ja.md#イオン式)の規則で決めます。配位子や最高酸化数などの一覧は、両方のファイルに同じものがあります。一致することは、Web アドインのテストで確認しています。`ChemFormatter.LibTests/Ions.tsv` はイオンと正しい結果の一覧で、両方の版のテストが読みます。イオンの読み方を直すときは、まずこのファイルに追加します。

[2 通りに読めるイオン](FORMATTING_RULES.ja.md#2-通りに読めるイオン)は、`src/core/ambiguity.ts` と `AmbiguousIon.cs` が見つけます。Web アドインの作業ウィンドウと Google アドオンのサイドバーは、この警告をいつも表示します。VSTO アドインは、設定のダイアログ (リボンの「設定...」) でオンにしている場合だけ、「イオン式」の実行後にダイアログで表示します。既定はオフです。設定は `UserSettings` がレジストリの `HKEY_CURRENT_USER\Software\ChemFormatter` に保存するので、Word、Excel、PowerPoint で共通です。

### 正規化と文字の位置

`Utility.Normalize` は、全角英数字などを対応する文字に置き換え、解析しやすくします。必ず **1 文字を 1 文字に** 変換するので、解析で得た位置を元の文書にそのまま使えます。文字数が変わる変換を加えると、書式の付く場所がずれます。

マイナス、ハイフン、ダッシュは[意味が違う](FORMATTING_RULES.ja.md#すべての機能に共通の手順)ので、区別します。規則では `-` と書かず、`Utility.Minus`、`Utility.Hyphen`、`Utility.Range` (Web アドインでは `MINUS`、`HYPHEN`、`RANGE`) を使います。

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

NMR 以外のコマンドは、通常は文字列の長さを変えません。例外は、斜体の 𝑡 や上付きの 𐞥 のように UTF-16 で 2 単位になる Unicode の文字で、設定がオンの場合だけ使います。そのため `StyleByCharQuery` と `CharacterFormatting` は、残りのコマンドの位置がずれないように、文字に置き換えるコマンドを最後に、文字列の末尾から順に返します。また、Word はこの文字のフォントを Cambria Math に変えるので、Word 用アドインは元のフォントを設定し直します。

### 書式の代わりに Unicode の文字を使う

Unicode の文字を使う設定がオンのときは、解析と適用の間で `CharacterFormatting` (TypeScript では `src/core/unicode.ts`) がコマンドを変換します。下付き、上付き、小型大文字のコマンドを `CharacterCommand` に置き換えます。このコマンドは、₃ のような文字を入れて、下付きや上付きの書式を外します。下付きの D のように Unicode にない文字では、元のコマンドを残します。解析の規則は、この設定を知りません。「文字でスタイル」と NMR には使いません。

Google アドオンには、太字と斜体にも同じような設定があります。`src/core/unicode.ts` の `withMathCharacters` が、上の変換の外側で、英字などを 𝑡 のような文字に置き換えます。もう一度書式設定できるように、このような文字は普通の文字として読みます。

小型大文字は、この設定によりません。どのアプリでも、ʟ のような文字に置き換えます。もう一度書式設定できるように、`Utility.Normalize` が ᴅ と ʟ を D と L として読みます。

既定は書式です。設定の保存先は、`UserSettings` がレジストリ、Web アドインが `localStorage`、Google アドオンがスクリプトのユーザー プロパティです。Web アドインの Excel のセルと Google スプレッドシートでは、いつも文字を使います。VSTO アドインの Excel では、設定がオンのとき、数式と数値のセルを飛ばします。文字列の一部を置き換えられないためです。

### 同位体を認識しない設定

この設定は、解析の段階で使います。`ChemFormulaQuery` と `IonFormulaQuery` には質量数を除く引数があり、`src/core/features.ts` には別の機能の組 `FEATURES_WITHOUT_ISOTOPES` があります。設定は呼び出す側が読むので、解析の部分は設定の保存先を知りません。保存先は、Unicode の文字を使う設定と同じです。

## アプリケーションごとの違い

| | Word | Excel | PowerPoint |
|---|---|---|---|
| 適用クラス | `WordApplyer` | `Applyer` | `Applyer` |
| 操作の対象 | `Selection` | セルまたは図形の `Characters` | `TextRange.Characters` |
| 対応する選択 | 文字列、表の列、図形 | セル、図形、グラフのタイトル | 文字列 |
| 小型大文字 | ʟ のような Unicode の文字 | Unicode の文字 (数式のセルを除く) | Unicode の文字 |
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

どのピークを読み取るかは、[FORMATTING_RULES.ja.md](FORMATTING_RULES.ja.md#nmr) で説明しています。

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

`build.ps1` が、ビルドから、インストーラーと Google アドオンのアーカイブの作成までを行います。

```mermaid
flowchart TD
    V["Version.cs"] --> B
    V --> M
    B["MSBuild<br/>ライブラリーとアドイン"] --> T["dotnet test<br/>ChemFormatter.LibTests"]
    T --> M["ChemFormatter.Msi<br/>ChemFormatter-バージョン.msi"]
    M --> S["ChemFormatter.Setup<br/>ChemFormatterSetup-バージョン.exe"]
    M --> A["artifacts"]
    S --> A
    V --> Z
    Z["npm test、export.mjs<br/>ChemFormatter-GoogleAddOn-バージョン.zip"] --> A
    H["SHA256SUMS.txt"] --> A
```

- アドインのビルドには、Visual Studio の MSBuild が必要です。VSTO のビルドタスクは .NET SDK に含まれていません。
- VSTO マニフェストには署名が必要です。証明書を指定しなければ、`Directory.Build.targets` が最初のビルドで自己署名の鍵を作ります。鍵はリポジトリーに含めません。
- `.github/workflows/release.yml` は、`Version.cs` の新しいバージョンが `master` にマージされると `build.ps1` を実行し、できたファイルをリリースとして公開します。自己署名の鍵はリリースのたびに新しくなります。Program Files にあるアドインは Office が信頼するので、利用者には影響しません。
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
| `NmrPeaks.tsv` | NMR のピーク 1 つずつと、読み取ったシフト、積分値、多重度、結合定数、コメント。読まないものは `not read` |

規則を変えるときは、まずこのどれかに行を追加してから、両方の版と [FORMATTING_RULES.ja.md](FORMATTING_RULES.ja.md) を直します。英語版の文書も同じように直します。文書の例は、Web アドインのテストで確かめています。ほかの機能は対象外です。NMR スペクトル全体の変換、添え字の切り替え、書式と Unicode 文字の変換、イオンの警告は、それぞれの版に別のテストがあります。Google アドオンは TypeScript のコードをそのまま使います。

### 適用の違い

- **Word**: Office.js では、文字の位置を番号で指定できません。`word-text.ts` は文字を検索し、同じ順番で現れたものを使います。出現回数が合わないときは、書式を付けずに中止します。解析は段落ごとに行います。
- **Excel**: Office.js では、セル内の一部だけに書式を付けられません。セルでは、`src/core/unicode.ts` が、下付き、上付き、小型大文字、斜体、太字を Unicode の文字に置き換えます。図形の文字列の斜体と太字は、書式で設定します。設定がオンのときは、文字に置き換えます。
- **PowerPoint**: VSTO アドインと同じく、`getSubstring` で位置を指定します。
- **NMR**: `src/core/nmr.ts` は、編集操作のコマンドの列ではなく、変換後の文字列と、書式ごとコピーする部分の位置を返します。
- **メッセージ**: リボンのボタンで書式を設定できなかったとき、作業ウィンドウの設定をオンにしている場合だけ、理由をダイアログで表示します。初期値はオフです。`src/settings.ts` が、作業ウィンドウとリボンのボタンのページで共有する `localStorage` に設定を保存します。

### 公開

```mermaid
flowchart LR
    M["master へのマージ"] --> A["GitHub Actions<br/>型チェック、テスト"]
    A --> Q{"Version.cs の<br/>バージョンは新しいか"}
    Q -->|"はい"| N["ビルドして、バージョンの<br/>フォルダーを追加"]
    Q -->|"いいえ"| L["ページと Google アドオン<br/>だけを更新"]
    N --> B["gh-pages ブランチ<br/>全バージョン"]
    L --> B
    B --> G["GitHub Pages"]
```

バージョンごとに `https://k-ujihara.github.io/ChemFormatter/4.0.0/` のような別の URL があり、公開したファイルは、手動でワークフローを実行して置き換えない限り変わりません。`manifest.xml` は、ボタンと、あるバージョンのページの URL を Office に伝えます。そのため、インストール済みのアドインは、利用者がもう一度インストールするまで同じバージョンのまま動きます。Microsoft から読み込む Office.js 本体だけは、別に更新されます。

`gh-pages` ブランチには、すべてのバージョンのファイルを保管しています。削除すると、次に公開したときに、古いバージョンのアドインが動かなくなります。開発とインストールの方法は [ChemFormatter.WebAddIn](../ChemFormatter.WebAddIn/README.ja.md) を参照してください。

## Google アドオン

`ChemFormatter.GoogleAddOn` は、Google ドキュメント、スプレッドシート、スライドで動きます。Google のサーバーで動く Apps Script です。解析には `ChemFormatter.WebAddIn/src/core` を読み込んで使うので、そこの規則を変えると両方に反映されます。

```mermaid
flowchart LR
    M["「拡張機能」メニュー"] --> E["main-docs.ts, main-sheets.ts,<br/>main-slides.ts"]
    B["サイドバー"] --> E
    E --> A["addon.ts<br/>メニュー、サイドバー、設定"]
    A --> K["Web アドインの src/core<br/>解析"]
    E --> H["docs.ts, sheets.ts, slides.ts<br/>適用"]
    H -->|"Apps Script"| O["文書"]
```

Apps Script はモジュールを読み込めないので、`scripts/build.mjs` が、アプリケーションごとに 1 つの `Code.js` にまとめます。出力先は `dist-docs`、`dist-sheets`、`dist-slides` です。Apps Script が見つけられるのは最上位の関数だけなので、コマンドと設定ごとの関数も加えます。各スクリプトがアクセスを求めるのは、対象の種類のファイルだけです。

| | Google ドキュメント | Google スプレッドシート | Google スライド |
|---|---|---|---|
| 下付き・上付き | 書式 | Unicode の文字 | 書式 |
| 斜体・太字 | 書式。設定で Unicode の文字 | 書式。設定で Unicode の文字 | 書式。設定で Unicode の文字 |
| 小型大文字 | Unicode の文字 | Unicode の文字 | Unicode の文字 |
| 文字でスタイル | 対応 | 非対応 | 対応 |
| NMR | 対応 | 非対応 | 非対応 |

- **Google スプレッドシート**: スクリプトは、セル内の一部を斜体や太字にできますが、下付きや上付きにはできません。Web アドインの Excel のセルと同じように、`src/core/unicode.ts` が文字に置き換えます。斜体と太字を文字にするのは、設定がオンのときだけです。
- **メッセージ**: サイドバーは、各コマンドの結果とイオンの警告を表示します。メニューのコマンドは、書式を設定できなかったものがあるときだけ、メッセージを表示します。

Google Workspace Marketplace では、まだ公開していません。利用者は、ビルド済みのファイルを Apps Script に貼り付けます。ファイルは、`build.ps1` が作る各リリースのアーカイブにあります。Web アドインのワークフローも、`master` のものを [Web ページ](https://k-ujihara.github.io/ChemFormatter/google.html)に公開します。インストールと開発の方法は [ChemFormatter.GoogleAddOn](../ChemFormatter.GoogleAddOn/README.ja.md) を参照してください。

## 機能を追加するとき

1. `ChemFormatter.Lib` に、`MakeCommand` を持つ解析クラスを追加します。
2. `ChemFormatter.LibTests` にテストを追加します。Web アドインにも同じ機能があれば、入力と正しい結果を `Formatting.tsv` に追加し、このファイルを読む両方の版のテストに機能を加えます。
3. 既存のコマンドで足りなければ `PCommand.cs` に追加し、3 つの適用クラスすべてに処理を書きます。適用クラスは知らないコマンドを無視するので、書き忘れてもエラーになりません。
4. アイコンを `ChemFormatter.Lib/Resources` に、文字列を `Resources.resx` と `Resources.ja.resx` に追加し、`CommonResourceManager` から参照できるようにします。
5. `Ribbon.ttinclude` と各 `Ribbon.tt` にボタンを追加し、`Ribbon.cs` を再生成します。
6. 各 `ThisAddIn.cs` にクリック時の処理を追加し、`Fire` に解析関数を渡します。
7. Web アドインでは、解析を `src/core/analyzers.ts` に移植して `src/core/features.ts` に登録し、`scripts/manifest.mjs` と `static/taskpane.html` にボタンを追加します。アイコンは `scripts/New-Icons.ps1` に追加して実行します。利用者が新しい機能を使えるのは、`Version.cs` のバージョンを上げて公開し、利用者がアドインを入れ直した後です。
8. Google アドオンでは、`main-docs.ts`、`main-sheets.ts`、`main-slides.ts` のうち、対応するアプリケーションのものに機能の名前と関数を追加し、関数の名前を `scripts/build.mjs` にも加えます。メニューとサイドバーの表示名は `src/strings.ts` にあります。

VSTO アドインの適用クラスとリボンには自動テストがなく、Web アドインと Google アドオンのテストは模擬オブジェクトを使っています。実際の Office と Google のアプリケーションで動作を確認してください。
