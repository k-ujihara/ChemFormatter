import { FEATURES } from "./core/features.ts";
import type { FeatureName } from "./core/features.ts";
import { UserMessage } from "./errors.ts";
import type { MessageKey } from "./errors.ts";
import * as excel from "./hosts/excel.ts";
import * as powerpoint from "./hosts/powerpoint.ts";
import * as word from "./hosts/word.ts";

export type ActionName = FeatureName | "nmr";

const supports = (set: string, version: string) => {
  if (!Office.context.requirements.isSetSupported(set, version))
    throw new UserMessage("unsupported");
};

async function dispatch(action: ActionName): Promise<void> {
  switch (Office.context.host) {
    case Office.HostType.Word:
      supports("WordApi", "1.3");
      return action === "nmr" ? await word.formatNmr() : await word.format(FEATURES[action]);
    case Office.HostType.Excel:
      supports("ExcelApi", "1.9");
      // Formatting in cells is already done with characters, and add-ins cannot read the fonts in a cell.
      if (action === "nmr" || action === "styleAsChar")
        throw new UserMessage("unsupported");
      return await excel.format(FEATURES[action]);
    case Office.HostType.PowerPoint:
      supports("PowerPointApi", "1.8");
      if (action === "nmr")
        throw new UserMessage("unsupported");
      return await powerpoint.format(FEATURES[action]);
    default:
      throw new UserMessage("unsupported");
  }
}

/** Returns what to tell the user, or undefined on success. */
export async function attempt(operation: () => Promise<unknown>): Promise<MessageKey | undefined> {
  try {
    await operation();
    return undefined;
  } catch (error) {
    if (error instanceof UserMessage)
      return error.key;
    console.error(error);
    return "unexpected";
  }
}

export const runAction = (action: ActionName) => attempt(() => dispatch(action));
