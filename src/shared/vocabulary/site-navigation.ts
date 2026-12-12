/**
 * The keys of the menu's built-in items and of the home page blocks (spec 08 §3.1, `menu` and `home`
 * groups). Shared by the server rules, the API contract and the Navigation screen.
 */
export const MENU_BUILTINS = ["home", "brief", "files", "opinion", "long_reads", "sections", "works", "about"] as const;
export type MenuBuiltin = (typeof MENU_BUILTINS)[number];

/** At most this many menu items, built-ins included (spec 08 §3.1). */
export const MENU_MAX_ITEMS = 12;

/**
 * The home page blocks under the lead story, in the prototype's order (spec 08 §6). Each content spec
 * renders its own block; this list only decides order and visibility (§2.1).
 */
export const HOME_BLOCKS = ["breaking", "since_last_visit", "brief", "latest", "active_files", "opinion", "long_reads", "most_read", "sections", "whatsapp_signup"] as const;
export type HomeBlockKey = (typeof HOME_BLOCKS)[number];

/** Placeholders the WhatsApp post template may use; `{link}` is required (spec 08 §3.1). */
export const WHATSAPP_PLACEHOLDERS = ["title", "points", "link"] as const;
