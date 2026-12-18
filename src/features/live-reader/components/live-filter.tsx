/** "الكل / المهم بس" as the prototype's segmented control; 44 px tall on phones. */
export function LiveFilter({ keyOnly, onChange, labels }: { keyOnly: boolean; onChange: (keyOnly: boolean) => void; labels: { all: string; keyOnly: string; filter: string } }) {
  const button = (active: boolean) => `min-h-11 px-4 text-sm font-semibold ${active ? "bg-primary/10 text-primary" : "text-muted-foreground"}`;
  return (
    <div role="group" aria-label={labels.filter} className="inline-flex self-start overflow-hidden rounded-lg border border-border bg-card">
      <button type="button" aria-pressed={!keyOnly} className={button(!keyOnly)} onClick={() => onChange(false)}>
        {labels.all}
      </button>
      <button type="button" aria-pressed={keyOnly} className={button(keyOnly)} onClick={() => onChange(true)}>
        {labels.keyOnly}
      </button>
    </div>
  );
}
