import type { SessionRepository } from "./ports/session-repository.port";
import type { SessionLoader } from "./session-loader";

export type MySessionItem = {
  id: string;
  device: string | null;
  country: string | null;
  createdAt: string;
  lastSeenAt: string;
  current: boolean;
};

/** Lists active full sessions for the signed-in staff member (spec 01 §4). */
export class ListMySessions {
  constructor(
    private readonly loader: SessionLoader,
    private readonly sessions: SessionRepository,
  ) {}

  async execute(token: string | null): Promise<MySessionItem[]> {
    const { session, member, now } = await this.loader.load(token);
    const active = await this.sessions.listActiveForUser(member.id, now);

    return active.map((item) => ({
      id: item.id,
      device: item.props.device,
      country: item.props.country,
      createdAt: item.props.createdAt.toISOString(),
      lastSeenAt: item.props.lastSeenAt.toISOString(),
      current: item.id === session.id,
    }));
  }
}
