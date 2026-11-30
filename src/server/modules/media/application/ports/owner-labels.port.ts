export interface OwnerLabelRef {
  ownerType: string;
  ownerId: string;
}

export interface OwnerLabel {
  title?: string;
  href?: string;
}

export function ownerLabelKey(ref: OwnerLabelRef): string {
  return `${ref.ownerType}:${ref.ownerId}`;
}

/** Resolves human-readable titles and dashboard links for entities that reference media. */
export interface OwnerLabels {
  resolve(items: readonly OwnerLabelRef[]): Promise<Map<string, OwnerLabel>>;
}

/** Default no-op implementation until owning modules (articles, works, etc.) register label resolvers. */
export class NullOwnerLabels implements OwnerLabels {
  async resolve(): Promise<Map<string, OwnerLabel>> {
    return new Map();
  }
}
