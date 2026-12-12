"use client";

import Link from "next/link";
import { Menu, X } from "lucide-react";
import { useRef, type ReactNode } from "react";
import type { FrameMenuItem } from "@/shared/contracts/site-frame.contract";

type DrawerItem = FrameMenuItem & { text: string };

/**
 * The phone menu: a side panel with every item and the sections listed under "Sections". It is a native
 * modal `<dialog>`: the browser keeps focus inside it, makes the page behind inert, closes it on Escape and
 * gives focus back to the button. No dialog library, so public pages stay light (Lighthouse script budget).
 * A tap on the backdrop (outside the panel) closes it too.
 */
export function MenuDrawer({ items, labels, children }: { items: DrawerItem[]; labels: { open: string; close: string; title: string }; children?: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();
  const closeOnBackdrop = (event: React.MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) close();
  };
  return (
    <>
      <button
        type="button"
        className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-muted lg:hidden"
        aria-label={labels.open}
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <Menu className="size-6" aria-hidden />
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="menu-drawer-title"
        onClick={closeOnBackdrop}
        className="m-0 h-dvh max-h-none w-[min(20rem,85vw)] max-w-none bg-transparent p-0 backdrop:bg-foreground/40"
      >
        <div className="flex h-full flex-col gap-1 overflow-y-auto bg-card p-4 text-foreground shadow-xl">
          <div className="flex items-center justify-between gap-2 ps-2">
            <h2 id="menu-drawer-title" className="font-display text-lg font-bold">
              {labels.title}
            </h2>
            <button type="button" onClick={close} className="grid size-11 place-items-center rounded-lg hover:bg-muted" aria-label={labels.close}>
              <X className="size-6" aria-hidden />
            </button>
          </div>
          <nav aria-label={labels.title}>
            <ul className="flex flex-col">
              {items.map((item) =>
                item.kind === "sections" ? (
                  <li key={item.key}>
                    <p className="px-3 pt-3 pb-1 text-xs font-bold text-muted-foreground">{item.text}</p>
                    <ul>
                      {item.sections.map((section) => (
                        <li key={section.href}>
                          <Link href={section.href} onClick={close} className="flex min-h-12 items-center rounded-[10px] px-3 font-semibold hover:bg-muted">
                            {section.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </li>
                ) : (
                  <li key={item.key}>
                    <Link href={item.href} onClick={close} className="flex min-h-12 items-center rounded-[10px] px-3 font-semibold hover:bg-muted">
                      {item.text}
                    </Link>
                  </li>
                ),
              )}
            </ul>
          </nav>
          {children ? <div className="mt-auto border-t pt-2">{children}</div> : null}
        </div>
      </dialog>
    </>
  );
}
