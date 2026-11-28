// Public surface of the health module. Importing it also registers its routes in the OpenAPI document.
import "./http/health.openapi";

export { CheckHealth } from "./application/check-health.use-case";
export { createGetHealthHandler } from "./http/get-health.route";
