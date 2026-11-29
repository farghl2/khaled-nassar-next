/** Every API path the frontend calls, in one place (CLAUDE.md §4). Paths are relative to /api. */
export const API_ENDPOINTS = {
  health: "/health",
  auth: {
    signIn: "/auth/sign-in",
    signOut: "/auth/sign-out",
    me: "/auth/me",
    password: "/auth/password",
    twoFactorSetup: "/auth/two-factor/setup",
    twoFactorConfirm: "/auth/two-factor/confirm",
    twoFactorVerify: "/auth/two-factor/verify",
    sessions: "/auth/sessions",
    session: (id: string) => `/auth/sessions/${id}`,
    revokeOtherSessions: "/auth/sessions/revoke-others",
    backupCodes: "/auth/backup-codes",
  },
  permissions: "/permissions",
  roles: {
    list: "/roles",
    detail: (id: string) => `/roles/${id}`,
  },
} as const;
