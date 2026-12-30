// \w and \b are ASCII-only in JavaScript but not in .NET, where the rules come from. Without these,
// "化合物t-Bu" would be analyzed differently from the VSTO add-ins.
export const W = String.raw`[\p{L}\p{Mn}\p{Nd}\p{Pc}]`;
export const B = `(?:(?<=${W})(?!${W})|(?<!${W})(?=${W}))`;

export interface Span { start: number; length: number; text: string }

/** The position of a named group, or undefined when it did not take part. The regex needs the d flag. */
export function group(match: RegExpMatchArray, name: string): Span | undefined {
  const range = (match as RegExpExecArray).indices?.groups?.[name];
  return range && { start: range[0], length: range[1] - range[0], text: match.groups![name]! };
}
