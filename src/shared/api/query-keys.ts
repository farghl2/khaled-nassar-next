/** React Query key factory: one entry per resource. */
export const queryKeys = {
  health: {
    all: ["health"] as const,
    status: () => [...queryKeys.health.all, "status"] as const,
  },
  auth: {
    all: ["auth"] as const,
    me: () => [...queryKeys.auth.all, "me"] as const,
    sessions: () => [...queryKeys.auth.all, "sessions"] as const,
  },
  staff: {
    all: ["staff"] as const,
    list: (filters: Record<string, unknown>) => [...queryKeys.staff.all, "list", filters] as const,
    roles: () => [...queryKeys.staff.all, "roles"] as const,
    detail: (id: string) => [...queryKeys.staff.all, "detail", id] as const,
    activity: (id: string, page: number) => [...queryKeys.staff.all, "activity", id, page] as const,
    signIns: (id: string, page: number) => [...queryKeys.staff.all, "sign-ins", id, page] as const,
  },
  roles: {
    all: ["roles"] as const,
    list: () => [...queryKeys.roles.all, "list"] as const,
    detail: (id: string) => [...queryKeys.roles.all, "detail", id] as const,
    permissions: () => [...queryKeys.roles.all, "permissions"] as const,
  },
  media: {
    all: ["media"] as const,
    list: (filters: Record<string, unknown>) => [...queryKeys.media.all, "list", filters] as const,
    detail: (id: string) => [...queryKeys.media.all, "detail", id] as const,
  },
  articles: {
    all: ["articles"] as const,
    list: (filters: Record<string, unknown>) => [...queryKeys.articles.all, "list", filters] as const,
    detail: (id: string) => [...queryKeys.articles.all, "detail", id] as const,
    slugCheck: (slug: string, articleId?: string) => [...queryKeys.articles.all, "slug-check", slug, articleId ?? ""] as const,
  },
} as const;
