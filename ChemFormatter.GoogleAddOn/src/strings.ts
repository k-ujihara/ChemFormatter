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
  useCharacters: "Use Unicode characters for subscripts, superscripts, and small capitals, such as CH₃OH and ʟ-Ala",
  sidebar: "Show sidebar",
  instruction: "Select text and click a button.",
  instructionCells: "Select cells and click a button.",
  working: "Formatting...",
  done: "Done.",
  noSelection: "Select the text to format.",
  noCells: "Select cells that contain text. Numbers, dates, and formulas are not formatted.",
  missingCharacters: "Some characters were not formatted, because they have no subscript or superscript form.",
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
  useCharacters: "下付き、上付き、小型大文字に、書式の代わりに Unicode の文字を使う (CH₃OH、ʟ-Ala など)",
  sidebar: "サイドバーを表示",
  instruction: "文字列を選択し、ボタンをクリックしてください。",
  instructionCells: "セルを選択し、ボタンをクリックしてください。",
  working: "書式を設定しています...",
  done: "完了しました。",
  noSelection: "書式を整える文字列を選択してください。",
  noCells: "文字列の入ったセルを選択してください。数値、日付、数式は対象外です。",
  missingCharacters: "下付きや上付きの形がない文字があったため、一部の書式は設定していません。",
  nothingFound: "選択範囲に、書式を整える対象がありませんでした。",
  nmrNotRecognized: "選択範囲を NMR のデータとして読み取れませんでした。",
};

export type TextKey = keyof typeof EN;

export const textsFor = (locale: string) => locale.toLowerCase().startsWith("ja") ? JA : EN;
