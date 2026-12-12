/** A line of the photo credits list, as the page gets it from the server. */
export type ImageCreditDto = { id: string; url: string; alt: string | null; credit: string | null; sourceUrl: string | null; license: string | null };
