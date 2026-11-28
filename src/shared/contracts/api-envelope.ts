/** Response envelope used by every API route (CLAUDE.md §0). */
export interface ApiResponse<TData, TMeta = Record<string, unknown>> {
  data: TData;
  message?: string;
  meta?: TMeta;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    fieldErrors?: Record<string, string[]>;
  };
}
