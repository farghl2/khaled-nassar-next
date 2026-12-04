import { seedDevelopmentStoryFiles, SEED_STORY_FILES } from "../development-seed";
import { storyFilesKit } from "../../application/__tests__/story-files-test-kit";

describe("story files development seed (spec 05 §7)", () => {
  it("adds the prototype files as drafts with their manual events, once", async () => {
    const kit = storyFilesKit();
    expect(await seedDevelopmentStoryFiles(kit.files, kit.events, kit.ids, kit.clock, "owner")).toBe(SEED_STORY_FILES.length);
    const mediaLaw = (await kit.files.findBySlug("media-law"))!;
    expect(mediaLaw.props.status).toBe("draft");
    expect(mediaLaw.isComplete("ar") && mediaLaw.isComplete("en")).toBe(true);
    expect((await kit.events.listForFile(mediaLaw.props.id)).map((event) => [event.props.eventDate, event.props.isKey])).toEqual(
      expect.arrayContaining([
        ["2026-10-04", true],
        ["2025-01-15", false],
      ]),
    );
    expect(await seedDevelopmentStoryFiles(kit.files, kit.events, kit.ids, kit.clock, "owner")).toBe(0);
  });
});
