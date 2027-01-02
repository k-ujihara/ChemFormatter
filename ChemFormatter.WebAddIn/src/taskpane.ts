import { describe } from "./core/ambiguity.ts";
import type { AmbiguousIon } from "./core/ambiguity.ts";
import { NMR_FORMATS, nmrFormatFromLabel } from "./core/nmr.ts";
import { getNmrFormat, setNmrFormat } from "./hosts/word.ts";
import { attempt, runAction } from "./run.ts";
import type { ActionName } from "./run.ts";
import { getIgnoreIsotopes, getUseSurrogatePairs, getShowDialog, getUseCharacters, getUseMathCharacters, getUseSansSerif, setIgnoreIsotopes, setUseSurrogatePairs, setShowDialog, setUseCharacters, setUseMathCharacters, setUseSansSerif } from "./settings.ts";
import { message, shared, version } from "./strings.ts";

const element = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

void Office.onReady(async ({ host }) => {
  const locale = Office.context.displayLanguage;
  document.documentElement.lang = locale;
  const status = element("status");
  const buttons = [...document.querySelectorAll<HTMLButtonElement>("button[data-action]")];

  for (const label of document.querySelectorAll<HTMLElement>("[data-text]"))
    label.textContent = shared(label.dataset["text"]!, locale);
  element("version").textContent = `ChemFormatter ${version}`;
  status.textContent = message("instruction", locale);

  element("settings-label").textContent = message("settings", locale);
  element("use-math-characters-label").textContent = message("useMathCharacters", locale);
  element("show-dialog-label").textContent = message("showDialog", locale);
  const bind = (id: string, get: () => boolean, set: (value: boolean) => boolean) => {
    const box = element<HTMLInputElement>(id);
    box.checked = get();
    box.addEventListener("change", () => {
      if (set(box.checked))
        return;
      box.checked = get();
      status.textContent = message("settingNotSaved", locale);
    });
  };
  bind("show-dialog", getShowDialog, setShowDialog);
  bind("use-characters", getUseCharacters, setUseCharacters);
  bind("use-surrogate-pairs", getUseSurrogatePairs, setUseSurrogatePairs);
  bind("use-math-characters", getUseMathCharacters, setUseMathCharacters);
  bind("use-sans-serif", getUseSansSerif, setUseSansSerif);
  bind("ignore-isotopes", getIgnoreIsotopes, setIgnoreIsotopes);

  const isWord = host === Office.HostType.Word;
  element("nmr").hidden = !isWord;
  element("style-as-char").hidden = host === Office.HostType.Excel;
  // Excel always uses characters for subscripts and superscripts. The choice there is about bold and italic in shapes.
  element("characters").hidden = host === Office.HostType.Excel;
  element("math-characters").hidden = host !== Office.HostType.Excel;

  async function run(operation: (ambiguous: AmbiguousIon[]) => ReturnType<typeof runAction>) {
    const ambiguous: AmbiguousIon[] = [];
    buttons.forEach(b => b.disabled = true);
    status.textContent = message("working", locale);
    const key = await operation(ambiguous) ?? "done";
    status.textContent = [message(key, locale), ...describe(ambiguous, locale)].join("\n");
    buttons.forEach(b => b.disabled = false);
  }
  for (const button of buttons)
    button.addEventListener("click", () => run(ambiguous => runAction(button.dataset["action"] as ActionName, ambiguous)));

  if (isWord) {
    const select = element<HTMLSelectElement>("nmr-format");
    for (const { label } of Object.values(NMR_FORMATS))
      select.add(new Option(label.replace("*J*", "𝐽"), label));
    const refresh = () => attempt(async () => select.value = (await getNmrFormat()).label);
    await refresh();
    // It may have been changed from the ribbon.
    select.addEventListener("focus", refresh);
    select.addEventListener("change", () => run(() => attempt(() => setNmrFormat(nmrFormatFromLabel(select.value)))));
  }
});
