import { message } from "./strings.ts";
import type { TextKey } from "./strings.ts";

const params = new URLSearchParams(location.search);
const locale = params.get("locale") ?? "en";
document.documentElement.lang = locale;
document.getElementById("message")!.textContent =
  message(params.get("key") as TextKey, locale) ?? message("unexpected", locale);
