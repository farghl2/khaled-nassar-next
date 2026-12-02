import { Skeleton } from "@/shared/components/ui/skeleton";

/** Mirrors the tag rows while they load (Rule 8). */
export function TagsSkeleton() {
  return (
    <ul className="flex flex-col gap-2" aria-hidden>
      {Array.from({ length: 6 }, (_, index) => (
        <li key={index} className="flex items-center gap-3 rounded-lg border border-border bg-card p-3">
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-3 w-32" />
          </div>
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="size-11 rounded-md" />
        </li>
      ))}
    </ul>
  );
}
