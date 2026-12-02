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
  staff: {
    list: "/staff",
    roles: "/staff/roles",
    detail: (id: string) => `/staff/${id}`,
    resetPassword: (id: string) => `/staff/${id}/reset-password`,
    resetTwoFactor: (id: string) => `/staff/${id}/reset-two-factor`,
    suspend: (id: string) => `/staff/${id}/suspend`,
    reactivate: (id: string) => `/staff/${id}/reactivate`,
    activity: (id: string) => `/staff/${id}/activity`,
    signIns: (id: string) => `/staff/${id}/sign-ins`,
  },
  permissions: "/permissions",
  roles: {
    list: "/roles",
    detail: (id: string) => `/roles/${id}`,
  },
  media: {
    list: "/media",
    detail: (id: string) => `/media/${id}`,
    privateLink: (id: string) => `/media/${id}/private-link`,
    uploads: "/media/uploads",
    uploadComplete: (uploadId: string) => `/media/uploads/${uploadId}/complete`,
  },
  sections: {
    list: "/sections",
    detail: (id: string) => `/sections/${id}`,
    order: "/sections/order",
  },
  tags: {
    list: "/tags",
    detail: (id: string) => `/tags/${id}`,
    suggestions: "/tags/suggestions",
  },
  slugs: {
    check: "/slugs/check",
  },
} as const;
