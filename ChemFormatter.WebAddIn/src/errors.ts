export type MessageKey = "unsupported" | "noSelection" | "nothingFound" | "nmrNotRecognized" | "cannotLocate" | "cellFormatting" | "unexpected";

/** Something the user should be told. The key is translated in strings.ts. */
export class UserMessage extends Error {
  readonly key: MessageKey;
  constructor(key: MessageKey) {
    super(key);
    this.key = key;
  }
}
