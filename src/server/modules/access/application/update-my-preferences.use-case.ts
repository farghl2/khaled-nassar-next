import type { Actor } from "@/server/platform/permissions/actor";
import type { StaffRepository } from "./ports/staff-repository.port";
import type { SessionLoader } from "./session-loader";

/** Saves the signed-in staff member's dashboard language preference (spec 01 §4). */
export class UpdateMyPreferences {
  constructor(
    private readonly loader: SessionLoader,
    private readonly staff: StaffRepository,
  ) {}

  async execute(input: { token: string | null; dashboardLanguage: "ar" | "en" }): Promise<Actor> {
    const { member, role } = await this.loader.load(input.token);
    member.changeDashboardLanguage(input.dashboardLanguage);
    await this.staff.save(member);

    return {
      id: member.id,
      name: member.props.name,
      email: member.props.email,
      roleKey: role.key,
      roleName: { ar: role.nameAr, en: role.nameEn },
      isOwner: role.key === "owner",
      permissions: new Set(role.permissions),
      dashboardLanguage: member.props.dashboardLanguage,
    };
  }
}
