import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

// The page of the ribbon buttons, with an application that supports nothing, so every button has a message.
const stored = new Map<string, string>();
const buttons = new Map<string, (event: { completed(): void }) => Promise<void>>();
const dialogs: URL[] = [];
const context: Record<string, unknown> = {
  host: "Other",
  displayLanguage: "ja-JP",
  ui: { displayDialogAsync: (url: string, _options: unknown, opened: () => void) => { dialogs.push(new URL(url)); opened(); } },
};
const storage = {
  getItem: (key: string) => stored.get(key) ?? null,
  setItem: (key: string, value: string) => { stored.set(key, value); },
};
const setStorage = (value: unknown) => Object.defineProperty(globalThis, "localStorage", { value, configurable: true });
Object.assign(globalThis, {
  location: { href: "https://example.com/4.0.0/commands.html" },
  Office: {
    context,
    HostType: { Word: "Word", Excel: "Excel", PowerPoint: "PowerPoint" },
    onReady: (ready: () => void) => { ready(); return Promise.resolve(); },
    actions: { associate: (name: string, run: (event: { completed(): void }) => Promise<void>) => buttons.set(name, run) },
  },
});
setStorage(storage);
await import("../src/commands.ts");
const { getShowDialog, setShowDialog } = await import("../src/settings.ts");

async function click(name: string) {
  let completed = 0;
  await buttons.get(name)!({ completed: () => completed++ });
  assert.equal(completed, 1);
}

beforeEach(() => {
  stored.clear();
  dialogs.length = 0;
  delete context["partitionKey"];
  setStorage(storage);
});

test("ribbon buttons show no dialog by default", async () => {
  await click("chemFormula");
  assert.equal(getShowDialog(), false);
  assert.equal(dialogs.length, 0);
});

test("ribbon buttons show a dialog only while the setting is on", async () => {
  assert.equal(setShowDialog(true), true);
  await click("chemFormula");
  assert.equal(dialogs.length, 1);
  assert.equal(dialogs[0]!.pathname, "/4.0.0/message.html");
  assert.equal(dialogs[0]!.searchParams.get("key"), "unsupported");
  setShowDialog(false);
  await click("chemFormula");
  assert.equal(dialogs.length, 1);
});

test("the setting is separated by partitionKey, and storage may be unavailable", async () => {
  setShowDialog(true);
  context["partitionKey"] = "p1";
  assert.equal(getShowDialog(), false);

  const blocked = () => { throw new Error("blocked"); };
  setStorage({ getItem: blocked, setItem: blocked });
  assert.equal(setShowDialog(true), false);
  await click("chemFormula");
  assert.equal(dialogs.length, 0);
});
