"use client";

import Link from "next/link";
import { Menu, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { useState, type ReactNode } from "react";
import type { FrameMenuItem } from "@/shared/contracts/site-frame.contract";

type DrawerItem = FrameMenuItem & { text: string };

/**
 * The phone menu: a side panel with every item and the sections listed under "Sections". Radix keeps
 * focus inside while it is open, closes it on Escape and gives focus back to the button.
 */
export function MenuDrawer({ items, labels, children }: { items: DrawerItem[]; labels: { open: string; close: string; title: string }; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-muted lg:hidden" aria-label={labels.open}>
        <Menu className="size-6" aria-hidden />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/40" />
        <Dialog.Content className="fixed inset-y-0 start-0 z-50 flex w-[min(20rem,85vw)] flex-col gap-1 overflow-y-auto bg-background p-3 shadow-xl outline-none">
          <div className="flex items-center justify-between gap-2 ps-2">
            <Dialog.Title className="font-display text-lg font-bold">{labels.title}</Dialog.Title>
            <Dialog.Close className="grid size-11 place-items-center rounded-lg hover:bg-muted" aria-label={labels.close}>
              <X className="size-6" aria-hidden />
            </Dialog.Close>
          </div>
          <Dialog.Description className="sr-only">{labels.title}</Dialog.Description>
          <nav aria-label={labels.title}>
            <ul className="flex flex-col">
              {items.map((item) =>
                item.kind === "sections" ? (
                  <li key={item.key}>
                    <p className="px-3 pt-3 pb-1 text-sm font-semibold text-muted-foreground">{item.text}</p>
                    <ul>
                      {item.sections.map((section) => (
                        <li key={section.href}>
                          <Link href={section.href} onClick={close} className="flex min-h-11 items-center rounded-lg px-3 ps-6 hover:bg-muted">
                            {section.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </li>
                ) : (
                  <li key={item.key}>
                    <Link href={item.href} onClick={close} className="flex min-h-11 items-center rounded-lg px-3 font-medium hover:bg-muted">
                      {item.text}
                    </Link>
                  </li>
                ),
              )}
            </ul>
          </nav>
          {children ? <div className="mt-auto border-t pt-2">{children}</div> : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
