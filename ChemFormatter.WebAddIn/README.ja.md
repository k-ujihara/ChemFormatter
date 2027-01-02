# ChemFormatter Office Web アドイン

[English](README.md) | 日本語

Office.js で作った ChemFormatter です。VSTO アドインと違い、Windows に加えて Mac と Web 版の Office でも動くように設計しています。リボンに ChemFormatter タブを追加し、同じボタンを作業ウィンドウにも表示します。

> [!NOTE]
> 自動テストでは、Office の代わりに模擬オブジェクトを使っています。変更したときは、実際の Office でも動作を確認してください。

## VSTO アドインとの違い

| | Web アドイン |
|---|---|
| Word | すべての機能があります。小型大文字は、いつも `ʟ` のような Unicode の文字にします。「文字でスタイル」で小型大文字の書式を変換するには、WordApiDesktop 1.3 が必要です。 |
| PowerPoint | 同じ機能があります。PowerPointApi 1.8 が必要です。 |
| Excel | セルではすべての書式を `CH₃OH` や `𝑡-BuOH` のような **Unicode の文字** に置き換えるため、[制限](#excel-での制限)があります。「文字でスタイル」のボタンはありません。 |
| Excel のグラフ | グラフのタイトルには対応していません。 |
| NMR (Word) | 表を文章にするとき、上の段落に続けるのは、選択範囲がその段落から始まる場合だけです。 |

Word では段落ごとに解析します。NMR の書式は VSTO アドインと同じ文書プロパティに保存するので、同じ文書で両方を使えます。

## Excel での制限

Office.js ではセル内の一部だけに書式を設定できないため、セルでは下付き、上付き、小型大文字、斜体、太字を Unicode の文字に置き換えます。

- [α]D の下付きの D のように、Unicode にない下付きと上付きは、通常の文字のままです。その旨は[メッセージ](#メッセージ)で確認できます。
- Unicode には斜体の数字と、太字や斜体の記号がないので、引用文献の巻数などは通常の文字のままです。ほかの部分を変換できたときは、メッセージを表示しません。
- 太字と斜体の文字は、通常の文字で検索しても見つからないことや、フォントに含まれていないことがあります。この文字を 2 文字と数えるソフトウェアもあります。
- 数値、日付、数式のセルは変更しません。
- 図形でも、下付きと上付きは Unicode の文字にします。Office.js では、図形の文字列に下付きと上付きの書式を設定できないためです。

作業ウィンドウには、Excel 用に次の設定があります。どちらも初期設定はオフです。

- 図形の文字列の斜体と太字は、通常は書式で設定します。設定をオンにすると、セルと同じように Unicode の文字にします。斜体の数字のように Unicode にないものは、オンにしても書式で設定します。
- 太字と斜体を `𝘵-BuOH` のようなサンセリフ体の文字にできます。

## 書式の代わりに Unicode の文字を使う

Word と PowerPoint では、作業ウィンドウの設定で、書式の代わりに `CH₃OH` のような Unicode の文字を使うようにできます。UTF-16 で 2 文字分になる文字も使う設定もあり、オンにすると、「文字でスタイル」で `𝑡𝑒𝑟𝑡` や `𝟏𝐚` のように太字と斜体の文字も変換し、上付きの q を `𐞥` にします。太字と斜体を `𝘵𝘦𝘳𝘵` のようなサンセリフ体にする設定もあります。どのアプリにも、13CO2 を ¹³CO₂ ではなく 13 個の CO₂ とする設定があります。どれも初期設定はオフです。リボンのボタンにも適用され、[メッセージ](#メッセージ)の設定と同じように保存されます。

## メッセージ

リボンのボタンで書式を設定できなかったとき、初期設定では何も表示しません。理由をダイアログで表示するには、ChemFormatter ボタンで作業ウィンドウを開き、「設定」のチェックボックスをオンにします。設定はコンピューターごとに保存され、Word、Excel、PowerPoint で別々になることがあります。作業ウィンドウのボタンを使ったときは、結果を常に作業ウィンドウに表示します。

## インストール

https://k-ujihara.github.io/ChemFormatter/ を開き、次のいずれかの方法で追加します。

- Windows: `install.cmd` をダウンロードし、ダブルクリックします。`manifest.xml` を `%LOCALAPPDATA%\ChemFormatter` に保存し、現在のユーザーに登録します。管理者権限は不要です。アドインを外すには `uninstall.cmd` を使います。
- Mac: [下のコマンド](#mac)を使います。
- Web 版の Office: [Microsoft のドキュメント](https://learn.microsoft.com/ja-jp/office/dev/add-ins/testing/sideload-office-add-ins-for-testing)に従って `manifest.xml` をアップロードします。
- 組織での配布: 管理者が Microsoft 365 管理センターで `manifest.xml` を追加します。

アドインは自動では更新されません。同じ方法でもう一度インストールするまで、インストールしたときのバージョンのまま動きます。古いバージョンを入れるには、ダウンロードのページの [Versions](https://k-ujihara.github.io/ChemFormatter/#versions) にある、そのバージョンの `install.cmd` または Mac 用のコマンドを使います。

### Mac

次をターミナルに貼り付けて実行します。ほかのアプリのデータへのアクセスを確認されたら、許可してください。

```
for app in Word Excel Powerpoint; do
  dir="$HOME/Library/Containers/com.microsoft.$app/Data/Documents/wef"
  mkdir -p "$dir" && curl -fsSL -o "$dir/chemformatter.xml" https://k-ujihara.github.io/ChemFormatter/manifest.xml
done
```

その後、Word、Excel、PowerPoint を終了して開き直し、「ホーム」→「アドイン」から ChemFormatter を選びます。アドインを外すには、次を実行します。

```
for app in Word Excel Powerpoint; do
  rm -f "$HOME/Library/Containers/com.microsoft.$app/Data/Documents/wef/chemformatter.xml"
done
```

## 開発

この手順は開発用です。公開されたアドインを使うだけなら必要ありません。Node.js 22.18 以降が必要です。Windows PowerShell で `npm` を実行できないときは、コマンドプロンプトを使ってください。

```
npm install
npm test
npm run typecheck
npm start
```

`npm start` は `dist` を作成し、https://localhost:3000 で配信します。初回は開発用の証明書を作成し、信頼するかどうかを確認します。証明書を削除するには `npx office-addin-dev-certs uninstall` を実行します。

起動したままにして、別のウィンドウから Word にアドインを追加します。ほかのアプリケーションでは `excel` か `powerpoint` を指定します。

```
npx office-addin-debugging start dist/manifest.xml desktop --app word --no-debug
```

アドインを外すには `npx office-addin-debugging stop dist/manifest.xml` を実行します。Web 版の Office では、[Microsoft のドキュメント](https://learn.microsoft.com/ja-jp/office/dev/add-ins/testing/sideload-office-add-ins-for-testing)に従って `dist/manifest.xml` をアップロードします。

## 配布

新しいバージョンを公開するには、`Version.cs` のバージョンを上げて `master` にマージします。`.github/workflows/web-addin.yml` が、`https://k-ujihara.github.io/ChemFormatter/<version>/` として GitHub Pages に追加します。マージしても、公開済みのバージョンは変わりません。ダウンロードのページには、すべてのバージョンの一覧が載ります。バージョンを上げなかった場合は、ページと Google アドオンだけを更新し、アドインに公開していない変更があれば実行結果に警告を表示します。

同じワークフローが、[Google アドオン](../ChemFormatter.GoogleAddOn/README.ja.md)のビルド済みのファイルを `google/` に公開します。こちらは、どちらかのアドインの変更をマージするたびに、バージョンを上げなくても置き換わります。

同じバージョン番号で変更を公開する手順は、次のとおりです。

1. `Version.cs` を変えずに、変更を `master` にマージします。
2. GitHub で Actions > Web add-in を開き、「Run workflow」をクリックします。
3. `master` ブランチを選び、「Publish the current version again, replacing its files」をオンにして、「Run workflow」をクリックします。

現在のバージョンのファイルが置き換わります。そのバージョンをインストール済みのアドインは、入れ直さなくても新しいファイルを使います。

`gh-pages` ブランチには、すべてのバージョンのファイルを保管しています。インストール済みのアドインがここのファイルを使うので、削除しないでください。

ほかの場所に置く場合は、ファイルを置く場所の HTTPS の URL を指定してビルドします。

```
ADDIN_URL=https://example.com/chemformatter npm run build
```

PowerShell では、先に `$env:ADDIN_URL = 'https://example.com/chemformatter'` を実行します。`dist` をその URL にアップロードし、`dist/manifest.xml` を Microsoft 365 管理センターなどから配布します。マニフェストは `npx office-addin-manifest validate dist/manifest.xml` で検証できます。このコマンドは、マニフェストを Microsoft のサービスに送信します。

## 構成

| 場所 | 役割 |
|---|---|
| `src/core` | `ChemFormatter.Lib` から移植した解析。Office には依存しません。 |
| `src/hosts` | 各アプリケーションへの適用 |
| `src/commands.ts`、`src/taskpane.ts`、`src/message.ts` | リボンのボタン、作業ウィンドウ、メッセージのダイアログ |
| `src/settings.ts` | 利用者の設定 |
| `site` | ダウンロードのページと、Google アドオンのページ |
| `scripts` | ビルド、公開、開発用サーバー、マニフェスト、アイコン |

バージョンは `Version.cs` から、ボタンの表示名は `ChemFormatter.Lib/Properties/Resources*.resx` から取得します。解析の規則は C# のコードと共有していないので、変更するときは `ChemFormatter.Lib` と `src/core` の両方を直してください。

Word のアドインでは、文字の位置を番号で指定できません。そのため `src/hosts/word-text.ts` では、文字を検索し、同じ順番で現れたものを使います。出現回数が合わないときは、文書を変更せずに中止します。
