const EN = {
  subDigits: "Sub. Digit Change",
  chemFormula: "Chem Formula",
  ionFormula: "Ion Formula",
  chemName: "Chem Name",
  citation: "Citation",
  opticalRotation: "Optical Rotation",
  styleAsChar: "Style as char",
  nmr: "NMR Spec",
  nmrFormat: "NMR Format",
  sidebar: "Show sidebar",
  instruction: "Select text and click a button.",
  working: "Formatting...",
  done: "Done.",
  noSelection: "Select the text to format.",
  nothingFound: "There was nothing to format in the selection.",
  nmrNotRecognized: "The selection could not be read as NMR data.",
};

const JA: typeof EN = {
  subDigits: "添字の上下",
  chemFormula: "化学式",
  ionFormula: "イオン式",
  chemName: "化合物名",
  citation: "文献引用",
  opticalRotation: "比旋光度",
  styleAsChar: "文字でスタイル",
  nmr: "NMR書式設定",
  nmrFormat: "NMR書式",
  sidebar: "サイドバーを表示",
  instruction: "文字列を選択し、ボタンをクリックしてください。",
  working: "書式を設定しています...",
  done: "完了しました。",
  noSelection: "書式を整える文字列を選択してください。",
  nothingFound: "選択範囲に、書式を整える対象がありませんでした。",
  nmrNotRecognized: "選択範囲を NMR のデータとして読み取れませんでした。",
};

export type TextKey = keyof typeof EN;

export const textsFor = (locale: string) => locale.toLowerCase().startsWith("ja") ? JA : EN;
