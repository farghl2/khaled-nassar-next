import { FileText, Headphones, Image as ImageIcon, type LucideIcon } from "lucide-react";
import type { MediaKind } from "../types/media.types";

const KIND_ICONS: Record<MediaKind, LucideIcon> = {
  image: ImageIcon,
  audio: Headphones,
  document: FileText,
};

export function MediaKindIcon({ kind, className }: { kind: MediaKind; className?: string }) {
  const Icon = KIND_ICONS[kind];
  return <Icon className={className} aria-hidden />;
}
