import Link from "next/link";

/**
 * "Request proofreading of your book": the link to the request form's page (spec 10 §2.2). Not prefetched:
 * prefetching the static form page would load its client code on About and the works page (script budget).
 */
export function RequestCta({ language, labels, framed = false }: { language: "ar" | "en"; labels: { title?: string; text?: string; action: string }; framed?: boolean }) {
  const link = (
    <Link href={`/${language}/works/request`} prefetch={false} className="inline-flex min-h-11 w-fit items-center rounded-lg bg-primary px-5 font-semibold text-primary-foreground hover:opacity-90">
      {labels.action}
    </Link>
  );
  if (!framed) return link;
  return (
    <div className="flex flex-col items-start gap-2 rounded-lg border border-border bg-card p-4">
      {labels.title ? <p className="font-display text-lg font-bold">{labels.title}</p> : null}
      {labels.text ? <p className="text-muted-foreground">{labels.text}</p> : null}
      {link}
    </div>
  );
}
