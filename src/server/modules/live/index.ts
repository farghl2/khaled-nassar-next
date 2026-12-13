// Public surface of the live module (spec 06): the lead-story pin now; the breaking banner comes in slice 4.
// Importing it also registers its routes in the OpenAPI document.
import "./http/lead-story.openapi";

export {
  createGetLeadStoryPinsHandler,
  createLeadStoryArticleOptionsHandler,
  createPinLeadStoryHandler,
  createRemoveLeadStoryPinHandler,
} from "./http/lead-story.routes";
export type { PublishedArticles as LivePublishedArticles } from "./application/ports/live-ports";
export { GetLeadStoryPins } from "./application/get-lead-story-pins.use-case";
export { GetPublicLeadStory, type PublicLeadStory } from "./application/get-public-lead-story.use-case";
export { PinLeadStory } from "./application/pin-lead-story.use-case";
export { RemoveLeadStoryPin } from "./application/remove-lead-story-pin.use-case";
export { SearchLeadStoryArticles } from "./application/search-lead-story-articles.use-case";
export { PrismaHomePinRepository } from "./infrastructure/prisma-home-pin-repository";
