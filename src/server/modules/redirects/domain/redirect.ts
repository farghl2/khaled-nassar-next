/** One old URL that permanently redirects to a new one (ERD Area 8, A-SITE-06). */
export interface Redirect {
  id: string;
  fromPath: string;
  toPath: string;
  /** Made by a slug change, a tag merge or a section move; false when added by hand (spec 08). */
  isAutomatic: boolean;
  createdBy: string | null;
}
