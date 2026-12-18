import { WORK_KINDS, WORK_LIMITS, PROOFREADING_REQUEST_LIMITS } from "@/shared/vocabulary/works";
import { fieldClass, type RequestFormLabels } from "./labels";

type Errors = Partial<Record<string, string>>;

const errorProps = (errors: Errors, field: string) => (errors[field] ? { "aria-invalid": true, "aria-describedby": `request-${field}-error` } : {});

export function FieldError({ errors, field }: { errors: Errors; field: string }) {
  return errors[field] ? (
    <p id={`request-${field}-error`} className="text-sm text-destructive">
      {errors[field]}
    </p>
  ) : null;
}

/** The book: title, its language, the kinds of work, words, deadline and the extra note (spec 10 §8). */
export function BookFields({ labels, errors, language, today }: { labels: RequestFormLabels; errors: Errors; language: "ar" | "en"; today?: string | undefined }) {
  const optional = <span className="font-normal text-muted-foreground">({labels.optional})</span>;
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="request-bookTitle" className="font-semibold">
          {labels.bookTitle}
        </label>
        <input id="request-bookTitle" name="bookTitle" required maxLength={WORK_LIMITS.title} className={fieldClass} {...errorProps(errors, "bookTitle")} />
        <FieldError errors={errors} field="bookTitle" />
      </div>
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 font-semibold">{labels.bookLanguage}</legend>
        <div className="flex gap-2">
          {(["ar", "en"] as const).map((value) => (
            <label key={value} lang={value} className="flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-lg border border-border px-3 font-semibold has-checked:border-primary has-checked:bg-primary-soft has-checked:text-primary">
              <input type="radio" name="bookLanguage" value={value} defaultChecked={value === language} className="sr-only" />
              {labels.languages[value]}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-1.5" {...(errors.kinds ? { "aria-describedby": "request-kinds-error" } : {})}>
        <legend className="mb-1.5 font-semibold">{labels.kinds}</legend>
        <div className="flex flex-wrap gap-2">
          {WORK_KINDS.map((kind, index) => (
            <label key={kind} className="flex min-h-11 cursor-pointer items-center rounded-full border border-border px-3.5 text-sm font-semibold has-checked:border-primary has-checked:bg-primary-soft has-checked:text-primary has-focus-visible:outline-2 has-focus-visible:outline-primary">
              <input type="checkbox" name="kinds" value={kind} defaultChecked={index === 0} className="sr-only" />
              {labels.kindNames[kind]}
            </label>
          ))}
        </div>
        <FieldError errors={errors} field="kinds" />
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="request-wordCount" className="font-semibold">
            {labels.wordCount} {optional}
          </label>
          <input id="request-wordCount" name="wordCount" type="number" inputMode="numeric" min={PROOFREADING_REQUEST_LIMITS.minWords} max={PROOFREADING_REQUEST_LIMITS.maxWords} placeholder="60000" className={fieldClass} {...errorProps(errors, "wordCount")} />
          <FieldError errors={errors} field="wordCount" />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="request-deadline" className="font-semibold">
            {labels.deadline} {optional}
          </label>
          <input id="request-deadline" name="deadline" type="date" min={today} className={fieldClass} {...errorProps(errors, "deadline")} />
          <FieldError errors={errors} field="deadline" />
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="request-note" className="font-semibold">
          {labels.note} {optional}
        </label>
        <textarea id="request-note" name="note" rows={4} maxLength={PROOFREADING_REQUEST_LIMITS.note} className={fieldClass} {...errorProps(errors, "note")} />
        <FieldError errors={errors} field="note" />
      </div>
    </>
  );
}
