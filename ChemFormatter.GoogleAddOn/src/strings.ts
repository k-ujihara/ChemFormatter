const EN = {
  chemFormula: "Chem Formula",
  ionFormula: "Ion Formula",
  chemName: "Chem Name",
  sidebar: "Show sidebar",
  instruction: "Select text and click a button.",
  working: "Formatting...",
  done: "Done.",
  noSelection: "Select the text to format.",
  nothingFound: "There was nothing to format in the selection.",
};

const JA: typeof EN = {
  chemFormula: "化学式",
  ionFormula: "イオン式",
  chemName: "化合物名",
  sidebar: "サイドバーを表示",
  instruction: "文字列を選択し、ボタンをクリックしてください。",
  working: "書式を設定しています...",
  done: "完了しました。",
  noSelection: "書式を整える文字列を選択してください。",
  nothingFound: "選択範囲に、書式を整える対象がありませんでした。",
};

export type TextKey = keyof typeof EN;

export const textsFor = (locale: string) => locale.toLowerCase().startsWith("ja") ? JA : EN;
