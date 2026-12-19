"use client";

import { useState } from "react";
import { FileUp } from "lucide-react";
import type { RequestClient, SampleRef } from "../lib/request-client";
import { checkSample, SAMPLE_ACCEPT, withFileName } from "../lib/sample-file";
import type { RequestFormLabels } from "./labels";

type State = { kind: "empty" } | { kind: "uploading"; share: number; name: string } | { kind: "ready"; name: string } | { kind: "error"; message: string };

/**
 * The optional sample (spec 10 §2.1): the picker only offers PDF and Word, a wrong file is cleared at once
 * with a message naming it, and a good one uploads straight to storage with progress.
 */
export function SampleField({ client, labels, onChange }: { client: () => RequestClient; labels: RequestFormLabels; onChange: (sample: SampleRef | null, busy: boolean) => void }) {
  const [state, setState] = useState<State>({ kind: "empty" });
  const [inputKey, setInputKey] = useState(0);
  const reject = (message: string) => {
    setInputKey((key) => key + 1);
    setState({ kind: "error", message });
    onChange(null, false);
  };

  const choose = async (file: File | undefined) => {
    onChange(null, false);
    if (!file) return setState({ kind: "empty" });
    const check = checkSample(file);
    if (!check.ok) return reject(withFileName(check.problem === "size" ? labels.sampleSize : labels.sampleType, file.name));
    setState({ kind: "uploading", share: 0, name: file.name });
    onChange(null, true);
    const outcome = await client().upload(file, (share) => setState({ kind: "uploading", share, name: file.name }));
    if (outcome.kind === "uploaded") {
      setState({ kind: "ready", name: file.name });
      return onChange(outcome.sample, false);
    }
    const label = outcome.kind === "rejected" ? (outcome.reason === "size" ? labels.sampleSize : labels.sampleType) : labels.sampleFailed;
    reject(withFileName(label, file.name));
  };

  const remove = () => {
    setInputKey((key) => key + 1);
    setState({ kind: "empty" });
    onChange(null, false);
  };

  const busy = state.kind === "uploading";
  return (
    <div className="flex flex-col gap-1.5">
      <span id="request-sample-label" className="font-semibold">
        {labels.sample} <span className="font-normal text-muted-foreground">({labels.optional})</span>
      </span>
      {state.kind === "ready" ? (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted/40 p-3">
          <span role="status" className="min-w-0 flex-1 text-sm font-semibold break-words">
            {labels.sampleReady}: <bdi>{state.name}</bdi>
          </span>
          <button type="button" onClick={remove} className="min-h-11 rounded-lg border border-border bg-background px-3 text-sm font-semibold hover:bg-muted">
            {labels.sampleRemove}
          </button>
        </div>
      ) : (
        <>
          <input
            key={inputKey}
            id="request-sample"
            type="file"
            accept={SAMPLE_ACCEPT}
            disabled={busy}
            aria-labelledby="request-sample-label"
            aria-describedby={state.kind === "error" ? "request-sample-hint request-sample-error" : "request-sample-hint"}
            aria-invalid={state.kind === "error" || undefined}
            onChange={(event) => void choose(event.target.files?.[0])}
            className="peer sr-only"
          />
          <label
            htmlFor="request-sample"
            className="flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border border-dashed border-input bg-background px-4 py-3 hover:bg-muted peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-disabled:cursor-wait peer-disabled:opacity-70 peer-aria-invalid:border-destructive"
          >
            <FileUp aria-hidden className="size-5 shrink-0 text-muted-foreground" />
            <span className="flex flex-col">
              <span className="font-semibold">{labels.sampleChoose}</span>
              <span id="request-sample-hint" className="text-sm text-muted-foreground">
                {labels.sampleHint}
              </span>
            </span>
          </label>
        </>
      )}
      {state.kind === "uploading" ? (
        <div className="flex flex-col gap-1">
          <progress value={state.share} max={1} aria-label={labels.sampleUploading} className="h-2 w-full overflow-hidden rounded-full accent-primary" />
          <span role="status" className="text-sm text-muted-foreground">
            <bdi>{state.name}</bdi> · {labels.sampleUploading} {Math.round(state.share * 100)}%
          </span>
        </div>
      ) : null}
      {state.kind === "error" ? (
        <p id="request-sample-error" role="alert" className="rounded-lg border border-destructive/50 px-3 py-2 text-sm font-semibold text-destructive">
          {state.message}
        </p>
      ) : null}
    </div>
  );
}
