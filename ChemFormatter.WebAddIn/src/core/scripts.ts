import type { Script } from "./commands.ts";

const SUB = ["aehijklmnoprsuvx0123456789+-=()", "ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛᵤᵥₓ₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎"] as const;
const SUP = [
  "ABDEGHIJKLMNOPRTUVWabcdeghijklmnoprtuvwxyz0123456789+-=()",
  "ᴬᴮᴰᴱᴳᴴᴵᴶᴷᴸᴹᴺᴼᴾᴿᵀᵁⱽᵂᵃᵇᶜᵈᵉᵍʰⁱʲᵏˡᵐⁿᵒᵖʳᵗᵘᵛʷˣʸᶻ⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾",
] as const;

const zip = (from: string, to: string) => new Map([...from].map((c, i) => [c, [...to][i]!]));

export const TO_SUBSCRIPT = zip(SUB[0], SUB[1]);
export const TO_SUPERSCRIPT = zip(SUP[0], SUP[1]);
export const FROM_SUBSCRIPT = zip(SUB[1], SUB[0]);
export const FROM_SUPERSCRIPT = zip(SUP[1], SUP[0]);

/** Splits a Unicode subscript or superscript character into the plain character and its script. */
export function unstyle(char: string): { char: string; script: Script } {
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
