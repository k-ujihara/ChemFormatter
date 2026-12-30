// The page without a UI that runs the ribbon buttons.
import { FEATURES } from "./core/features.ts";
import type { FeatureName } from "./core/features.ts";
import { NMR_FORMATS } from "./core/nmr.ts";
import type { MessageKey } from "./errors.ts";
import { setNmrFormat } from "./hosts/word.ts";
import { attempt, runAction } from "./run.ts";
import { getShowDialog } from "./settings.ts";

function showMessage(key: MessageKey): Promise<void> {
  const url = new URL("message.html", location.href);
  url.searchParams.set("key", key);
  url.searchParams.set("locale", Office.context.displayLanguage);
  // Resolves when the dialog has opened, because the ribbon button waits for it.
  return new Promise(resolve =>
    Office.context.ui.displayDialogAsync(url.href, { height: 25, width: 30, displayInIframe: true }, () => resolve()));
}

function associate(name: string, run: () => Promise<MessageKey | undefined>) {
  Office.actions.associate(name, async (event: Office.AddinCommands.Event) => {
    try {
      const key = await run();
      if (key && getShowDialog())
        await showMessage(key);
    } finally {
      event.completed();
    }
  });
}

void Office.onReady(() => {
  for (const name of Object.keys(FEATURES) as FeatureName[])
    associate(name, () => runAction(name));
  associate("nmr", () => runAction("nmr"));
  for (const [name, format] of Object.entries(NMR_FORMATS))
    associate(`nmrFormat${name}`, () => attempt(() => setNmrFormat(format)));
});
