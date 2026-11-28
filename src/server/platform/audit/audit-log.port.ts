/**
 * One thing someone did (T-OPS-02, A-USER-06). Every module records its actions here.
 * `actorId` is null for system jobs. Never put secrets in details: they are removed anyway.
 */
export type AuditEntry = {
  actorId: string | null;
  /** e.g. sign_in, sign_in_failed, account_locked, staff_created, role_change, publish */
  action: string;
  /** e.g. app_user, role, article_translation */
  entityType: string;
  entityId?: string;
  revisionId?: string;
  details?: Record<string, unknown>;
};

export interface AuditLog {
  record(entry: AuditEntry): Promise<void>;
}
