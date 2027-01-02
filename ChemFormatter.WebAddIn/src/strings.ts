import type { MessageKey } from "./errors.ts";

/** Texts shared with the VSTO add-ins. build.mjs reads them from ChemFormatter.Lib/Properties/Resources*.resx. */
declare const SHARED_STRINGS: Record<string, Record<string, string>>;
declare const VERSION: string;

export const version = VERSION;

const EN: Record<MessageKey | "done" | "working" | "instruction" | "settings" | "useMathCharacters" | "showDialog" | "settingNotSaved", string> = {
  done: "Done.",
  working: "Formatting...",
  instruction: "Select text and click a button.",
  settings: "Settings",
  useMathCharacters: "Use Unicode characters for bold and italic in shapes too, such as 𝑡-BuOH (cells always use them)",
  showDialog: "Show a dialog when a ribbon button could not format the text",
  settingNotSaved: "The setting could not be saved.",
  unsupported: "This version of Office does not support this feature.",
  noSelection: "Select the text to format.",
  nothingFound: "There was nothing to format in the selection.",
  nmrNotRecognized: "The selection could not be read as NMR data.",
  cannotLocate: "Some characters could not be located in the document. Select a smaller part and try again.",
  cellFormatting: "Some formatting was not applied. In Excel, add-ins use Unicode characters instead of formatting, and some characters have no such form.",
  unexpected: "An unexpected error occurred. If you are editing a cell, finish editing and try again.",
};

const JA: typeof EN = {
  done: "完了しました。",
  working: "書式を設定しています...",
  instruction: "文字列を選択し、ボタンをクリックしてください。",
  settings: "設定",
  useMathCharacters: "図形の太字と斜体にも、書式の代わりに Unicode の文字を使う (𝑡-BuOH など。セルではいつも使います)",
  showDialog: "リボンのボタンで書式を設定できなかったときに、ダイアログを表示する",
  settingNotSaved: "設定を保存できませんでした。",
  unsupported: "このバージョンの Office では、この機能を使えません。",
  noSelection: "書式を整える文字列を選択してください。",
  nothingFound: "選択範囲に、書式を整える対象がありませんでした。",
  nmrNotRecognized: "選択範囲を NMR のデータとして読み取れませんでした。",
  cannotLocate: "文書内で位置を特定できない文字がありました。選択範囲を狭くして、もう一度お試しください。",
  cellFormatting: "一部の書式は設定していません。Excel のアドインでは、書式の代わりに Unicode の文字を使いますが、該当する形がない文字もあります。",
  unexpected: "予期しないエラーが発生しました。セルを編集中の場合は、編集を終えてからもう一度お試しください。",
};

export type TextKey = keyof typeof EN;

const languageOf = (locale: string) => locale.toLowerCase().split("-")[0]!;

export const message = (key: TextKey, locale: string) => (languageOf(locale) === "ja" ? JA : EN)[key];
export const shared = (key: string, locale: string) =>
  SHARED_STRINGS[languageOf(locale)]?.[key] ?? SHARED_STRINGS["en"]![key]!;
