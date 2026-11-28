import { isAxiosError } from "axios";
import { toast } from "sonner";
import { useErrorStore } from "@/shared/stores/error.store";
import type { ApiErrorBody } from "@/shared/contracts/api-envelope";

interface ReportOptions {
  source?: string;
  message?: string;
  silentToast?: boolean;
}

/** Normalizes any error, stores it, and shows one toast (CLAUDE.md Rule 5). */
export function reportError(error: unknown, options: ReportOptions = {}): void {
  let statusCode: number | undefined;
  let body: ApiErrorBody["error"] | undefined;

  if (isAxiosError<ApiErrorBody>(error)) {
    statusCode = error.response?.status;
    body = error.response?.data?.error;
  }

  const message =
    options.message ?? body?.message ?? (error instanceof Error ? error.message : "Something went wrong");

  useErrorStore.getState().setError({
    message,
    statusCode,
    code: body?.code,
    fieldErrors: body?.fieldErrors,
    source: options.source,
  });

  if (!options.silentToast) toast.error(message);
}
