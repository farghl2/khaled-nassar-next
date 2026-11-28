import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { reportError } from "@/shared/lib/report-error";

declare module "@tanstack/react-query" {
  interface Register {
    queryMeta: { silent?: boolean; errorMessage?: string };
    mutationMeta: { silent?: boolean; errorMessage?: string };
  }
}

function isUnauthorized(error: unknown): boolean {
  return isAxiosError(error) && error.response?.status === 401;
}

/** One query client; every query and mutation error is reported unless meta.silent is set. */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        if (query.meta?.silent || isUnauthorized(error)) return;
        reportError(error, { source: "query", message: query.meta?.errorMessage });
      },
    }),
    mutationCache: new MutationCache({
      onError: (error, _variables, _context, mutation) => {
        if (mutation.meta?.silent || isUnauthorized(error)) return;
        reportError(error, { source: "mutation", message: mutation.meta?.errorMessage });
      },
    }),
    defaultOptions: {
      queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
    },
  });
}
