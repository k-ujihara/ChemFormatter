import type { Script } from "./commands.ts";

const SUB = ["aehijklmnoprsuvx0123456789+-=()", "ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛᵤᵥₓ₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎"] as const;
const SUP = [
  "ABDEGHIJKLMNOPRTUVWabcdeghijklmnoprtuvwxyz0123456789+-=()",
  "ᴬᴮᴰᴱᴳᴴᴵᴶᴷᴸᴹᴺᴼᴾᴿᵀᵁⱽᵂᵃᵇᶜᵈᵉᵍʰⁱʲᵏˡᵐⁿᵒᵖʳᵗᵘᵛʷˣʸᶻ⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾",
] as const;
// Unicode has no small capital X.
const SMALL_CAPITALS = ["ABCDEFGHIJKLMNOPQRSTUVWYZ", "ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘꞯʀꜱᴛᴜᴠᴡʏᴢ"] as const;

const zip = (from: string, to: string) => new Map([...from].map((c, i) => [c, [...to][i]!]));

export const TO_SUBSCRIPT = zip(SUB[0], SUB[1]);
export const TO_SUPERSCRIPT = zip(SUP[0], SUP[1]);
export const FROM_SUBSCRIPT = zip(SUB[1], SUB[0]);
export const FROM_SUPERSCRIPT = zip(SUP[1], SUP[0]);

export const TO_SMALL_CAPITAL = zip(SMALL_CAPITALS[0], SMALL_CAPITALS[1]);
export const FROM_SMALL_CAPITAL = zip(SMALL_CAPITALS[1], SMALL_CAPITALS[0]);

/** Letters without a small capital stay as they are. */
export const toSmallCapitals = (text: string) => [...text].map(c => TO_SMALL_CAPITAL.get(c.toUpperCase()) ?? c).join("");

/** Splits a Unicode subscript, superscript, or small capital into the plain character and its style. A small capital gives a capital. */
export function unstyle(char: string): { char: string; script: Script; smallCaps?: true } {
  const capital = FROM_SMALL_CAPITAL.get(char);
  if (capital !== undefined)
    return { char: capital, script: "normal", smallCaps: true };
  const sub = FROM_SUBSCRIPT.get(char);
  if (sub !== undefined)
    return { char: sub, script: "subscript" };
  const sup = FROM_SUPERSCRIPT.get(char);
  if (sup !== undefined)
    return { char: sup, script: "superscript" };
  return { char, script: "normal" };
}

/** Returns undefined when Unicode has no such character. */
export function style(char: string, script: Script): string | undefined {
  switch (script) {
    case "normal": return char;
    case "subscript": return TO_SUBSCRIPT.get(char);
    case "superscript": return TO_SUPERSCRIPT.get(char);
  }
}
