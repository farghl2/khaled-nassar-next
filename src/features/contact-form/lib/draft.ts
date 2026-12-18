/** Typed text kept on the reader's device until it is sent (spec 09 §8), so a closed tab loses nothing. */
const KEY = "kn:contact-draft";

export type ContactDraft = { name: string; contact: string; message: string; type: string };

const EMPTY: ContactDraft = { name: "", contact: "", message: "", type: "" };

export function loadDraft(storage: Pick<Storage, "getItem"> | undefined): ContactDraft {
  try {
    const raw = storage?.getItem(KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Partial<ContactDraft>;
    return {
      name: typeof parsed.name === "string" ? parsed.name : "",
      contact: typeof parsed.contact === "string" ? parsed.contact : "",
      message: typeof parsed.message === "string" ? parsed.message : "",
      type: typeof parsed.type === "string" ? parsed.type : "",
    };
  } catch {
    return EMPTY;
  }
}

export function saveDraft(storage: Pick<Storage, "setItem" | "removeItem"> | undefined, draft: ContactDraft): void {
  try {
    if (!draft.name && !draft.contact && !draft.message) storage?.removeItem(KEY);
    else storage?.setItem(KEY, JSON.stringify(draft));
  } catch {
    // Private mode or a full disk: the form still works without the draft.
  }
}

export function clearDraft(storage: Pick<Storage, "removeItem"> | undefined): void {
  try {
    storage?.removeItem(KEY);
  } catch {
    // Nothing to do.
  }
}
