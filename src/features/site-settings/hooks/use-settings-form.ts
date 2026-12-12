"use client";

import { useEffect, useState } from "react";
import type { SettingsGroupDto, SettingsGroupKey, SettingsValues } from "@/shared/contracts/site-settings.contract";
import { clearDraft, readDraft, useSaveDraft } from "@/shared/utils/form-draft";
import { sameValue, usableDraft, type KeptDraft } from "../lib/unsaved-changes";
import { useSaveSettingsGroup } from "./use-site-settings";

/**
 * The state of one settings form: the edited value, whether it differs from the saved one, the kept draft
 * on this device (A-FORM-01) and Save with the loaded version (spec 08 §2.3).
 */
export function useSettingsForm<Key extends SettingsGroupKey>(group: SettingsGroupDto<Key>) {
  const draftKey = `settings:${group.key}`;
  const [values, setValues] = useState<SettingsValues[Key]>(() => usableDraft(readDraft<KeptDraft<SettingsValues[Key]>>(draftKey), group.version, group.value) ?? group.value);
  const [restoredDraft] = useState(() => !sameValue(values, group.value));
  // What the form started from. A newer server value (another tab saved, a refetch) replaces it only while
  // nothing is edited; with edits, Save keeps the old version so the server answers SETTINGS_CHANGED.
  const [base, setBase] = useState({ value: group.value, version: group.version });
  if (group.version !== base.version || group.value !== base.value) {
    const edited = !sameValue(values, base.value);
    if (!edited) setValues(group.value);
    if (!edited || sameValue(values, group.value)) setBase({ value: group.value, version: group.version });
  }
  const save = useSaveSettingsGroup(group.key);
  const dirty = !sameValue(values, group.value);
  useSaveDraft<KeptDraft<SettingsValues[Key]>>(draftKey, { version: base.version, value: values }, dirty);

  // Once saved (or edited back to the saved value), the kept draft is no longer needed.
  useEffect(() => {
    if (!dirty) clearDraft(draftKey);
  }, [dirty, draftKey]);

  const set =
    <Field extends keyof SettingsValues[Key]>(field: Field) =>
    (value: SettingsValues[Key][Field]) =>
      setValues((current) => ({ ...current, [field]: value }));

  return {
    values,
    setValues,
    set,
    dirty,
    restoredDraft,
    saving: save.isPending,
    error: save.error,
    /** Saves; `onSaved` runs after the server accepted it (e.g. leave the page). */
    submit: (onSaved?: () => void, confirmation?: string) =>
      save.mutate(
        { value: values, version: base.version, ...(confirmation !== undefined ? { confirmation } : {}) },
        {
          onSuccess: () => {
            clearDraft(draftKey);
            onSaved?.();
          },
        },
      ),
    discard: () => {
      clearDraft(draftKey);
      setValues(group.value);
    },
  };
}

export type SettingsForm = Pick<ReturnType<typeof useSettingsForm>, "dirty" | "saving" | "restoredDraft" | "discard"> & { submit: (onSaved?: () => void) => void };
