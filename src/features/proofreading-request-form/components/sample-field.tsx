"use client";

import { useState } from "react";
import { SAMPLE_CONTENT_TYPES, PROOFREADING_REQUEST_LIMITS } from "@/shared/vocabulary/works";
import type { RequestClient, SampleRef } from "../lib/request-client";
import { fieldClass, type RequestFormLabels } from "./labels";

type State = { kind: "empty" } | { kind: "uploading"; share: number; name: string } | { kind: "ready"; name: string } | { kind: "error"; message: string };

/**
 * The optional sample (spec 10 §2.1): uploads as soon as it is chosen, with progress, straight to storage.
 * The form waits for it; the reader can remove it and choose another.
 */
export function SampleField({ client, labels, onChange }: { client: () => RequestClient; labels: RequestFormLabels; onChange: (sample: SampleRef | null, busy: boolean) => void }) {
  const [state, setState] = useState<State>({ kind: "empty" });
  const [inputKey, setInputKey] = useState(0);

  const choose = async (file: File | undefined) => {
    onChange(null, false);
    if (!file) return setState({ kind: "empty" });
    if (!(SAMPLE_CONTENT_TYPES as readonly string[]).includes(file.type)) return setState({ kind: "error", message: labels.sampleType });
    if (file.size > PROOFREADING_REQUEST_LIMITS.sampleBytes) return setState({ kind: "error", message: labels.sampleSize });
    setState({ kind: "uploading", share: 0, name: file.name });
    onChange(null, true);
    const outcome = await client().upload(file, (share) => setState({ kind: "uploading", share, name: file.name }));
    if (outcome.kind === "uploaded") {
      setState({ kind: "ready", name: file.name });
      onChange(outcome.sample, false);
    } else {
      const message = outcome.kind === "rejected" ? (outcome.reason === "size" ? labels.sampleSize : labels.sampleType) : labels.sampleFailed;
      setState({ kind: "error", message });
      onChange(null, false);
    }
  };

  const remove = () => {
    setState({ kind: "empty" });
    setInputKey((key) => key + 1);
    onChange(null, false);
  };

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="request-sample" className="font-semibold">
        {labels.sample} <span className="font-normal text-muted-foreground">({labels.optional})</span>
      </label>
      <p id="request-sample-hint" className="text-sm text-muted-foreground">
        {labels.sampleHint}
      </p>
      <input
        key={inputKey}
        id="request-sample"
        type="file"
        accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        aria-describedby={state.kind === "error" ? "request-sample-hint request-sample-error" : "request-sample-hint"}
        aria-invalid={state.kind === "error" || undefined}
        onChange={(event) => void choose(event.target.files?.[0])}
        className={`${fieldClass} file:me-3 file:min-h-9 file:rounded-md file:border-0 file:bg-muted file:px-3 file:font-semibold`}
      />
      {state.kind === "uploading" ? (
        <div className="flex flex-col gap-1">
          <progress value={state.share} max={1} aria-label={labels.sampleUploading} className="h-2 w-full overflow-hidden rounded-full accent-primary" />
          <span role="status" className="text-sm text-muted-foreground">
            {labels.sampleUploading} {Math.round(state.share * 100)}%
          </span>
        </div>
      ) : null}
      {state.kind === "ready" ? (
        <div className="flex flex-wrap items-center gap-2">
          <span role="status" className="text-sm font-semibold">
            {labels.sampleReady}: <bdi>{state.name}</bdi>
          </span>
          <button type="button" onClick={remove} className="min-h-11 rounded-lg border border-border px-3 text-sm font-semibold hover:bg-muted">
            {labels.sampleRemove}
          </button>
        </div>
      ) : null}
      {state.kind === "error" ? (
        <p id="request-sample-error" role="alert" className="text-sm text-destructive">
          {state.message}
        </p>
      ) : null}
    </div>
  );
}
