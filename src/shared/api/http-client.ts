import axios from "axios";

/**
 * Axios instance for the dashboard. Sends the page language and an Idempotency-Key on writes,
 * so a write retried after a dropped connection is applied once (CLAUDE.md §0).
 */
export const httpClient = axios.create({ baseURL: "/api", timeout: 20_000 });

const WRITE_METHODS = new Set(["post", "put", "patch", "delete"]);

httpClient.interceptors.request.use((config) => {
  if (typeof document !== "undefined") {
    config.headers.set("Accept-Language", document.documentElement.lang || "ar");
  }
  if (config.method && WRITE_METHODS.has(config.method) && !config.headers.has("Idempotency-Key")) {
    config.headers.set("Idempotency-Key", crypto.randomUUID());
  }
  return config;
});
