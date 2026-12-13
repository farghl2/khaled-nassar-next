import type { ClockPort } from "@/server/platform/clock/clock.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { BreakingAlertRepository } from "../domain/breaking-alert-repository";
import type { Language } from "../domain/home-pin";
import type { BreakingAlertView, BreakingViews } from "./breaking-views";
import { MANAGE_BREAKING } from "./permissions";

export type ListBreakingHistoryInput = { language?: Language; page: number; pageSize: number };

/** Every banner, newest first, ended ones included (spec 06 §4.2, the banner screen's history). */
export class ListBreakingHistory {
  constructor(
    private readonly alerts: BreakingAlertRepository,
    private readonly views: BreakingViews,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, input: ListBreakingHistoryInput): Promise<{ items: BreakingAlertView[]; meta: { page: number; pageSize: number; total: number } }> {
    requirePermission(actor, MANAGE_BREAKING);
    const { items, total } = await this.alerts.list({ ...(input.language ? { language: input.language } : {}), page: input.page, pageSize: input.pageSize });
    return { items: await this.views.views(items, this.clock.now()), meta: { page: input.page, pageSize: input.pageSize, total } };
  }
}
