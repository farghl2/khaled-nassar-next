import Link from "next/link";
import { Inbox } from "lucide-react";

/** Empty state with one way out (a link home, or "Show all" when a type filter left nothing). */
export function CollectionEmpty({ message, action }: { message: string; action: { href: string; label: string } }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-lg border border-dashed border-border p-10 text-center">
      <Inbox className="size-10 text-muted-foreground" aria-hidden />
      <p className="text-lg text-muted-foreground">{message}</p>
      <Link href={action.href} className="inline-flex min-h-11 items-center rounded-full border border-border px-5 font-semibold hover:border-primary">
        {action.label}
      </Link>
    </div>
  );
}
