import { describe } from "./core/ambiguity.ts";
import type { AmbiguousIon } from "./core/ambiguity.ts";
import { NMR_FORMATS, nmrFormatFromLabel } from "./core/nmr.ts";
import { getNmrFormat, setNmrFormat } from "./hosts/word.ts";
import { attempt, runAction } from "./run.ts";
import type { ActionName } from "./run.ts";
import { getShowDialog, setShowDialog } from "./settings.ts";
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

  const showDialog = element<HTMLInputElement>("show-dialog");
  element("settings-label").textContent = message("settings", locale);
  element("show-dialog-label").textContent = message("showDialog", locale);
  showDialog.checked = getShowDialog();
  showDialog.addEventListener("change", () => {
    if (setShowDialog(showDialog.checked))
      return;
    showDialog.checked = getShowDialog();
    status.textContent = message("settingNotSaved", locale);
  });

  const isWord = host === Office.HostType.Word;
  element("nmr").hidden = !isWord;
  element("style-as-char").hidden = host === Office.HostType.Excel;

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
