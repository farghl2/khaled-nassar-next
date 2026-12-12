// Public surface of the redirects module (ERD Area 8; built with spec 04 slice 2, used by articles, sections,
// tags and story files). The redirects screen (A-SITE-06) comes with spec 08.
export { AddSlugRedirect } from "./application/add-slug-redirect.use-case";
export { FindRedirect } from "./application/find-redirect.use-case";
export { IsSlugReserved } from "./application/is-slug-reserved.use-case";
export { slugPath, slugPaths, type SlugKind, type SiteLanguage } from "./domain/redirect-paths";
export { AddManualRedirect, DeleteRedirect, ListRedirects, UpdateRedirect, type LivePages, type RedirectView } from "./application/manual-redirects.use-cases";
export { createAddRedirectHandler, createDeleteRedirectHandler, createListRedirectsHandler, createUpdateRedirectHandler } from "./http/redirects.routes";
import "./http/redirects.openapi";
