import { briefKit, NOW } from "../../application/__tests__/brief-test-kit";
import { BriefDate } from "../../domain/brief-date";
import { seedDevelopmentBriefs, SEED_DRAFT_ITEMS, SEED_PUBLISHED_ITEMS } from "../development-seed";

describe("brief development seed (spec 06 §7)", () => {
  it("adds yesterday's published Arabic brief and today's draft, once", async () => {
    const kit = briefKit();
    expect(await seedDevelopmentBriefs(kit.briefs, kit.ids, kit.clock, "owner")).toBe(2);

    const today = BriefDate.today(NOW);
    const published = (await kit.briefs.findByLanguageAndDate("ar", today.addDays(-1)))!;
    expect(published.props.status).toBe("published");
    expect(published.props.items).toHaveLength(SEED_PUBLISHED_ITEMS.length);
    // 07:00 Kuwait time on 30 November 2026.
    expect(published.props.publishedAt?.toISOString()).toBe("2026-11-30T04:00:00.000Z");

    const draft = (await kit.briefs.findByLanguageAndDate("ar", today))!;
    expect(draft.props.status).toBe("draft");
    expect(draft.props.items.map((item) => item.props.whatHappened)).toEqual(SEED_DRAFT_ITEMS.map((item) => item.whatHappened));

    expect(await seedDevelopmentBriefs(kit.briefs, kit.ids, kit.clock, "owner")).toBe(0);
  });
});
