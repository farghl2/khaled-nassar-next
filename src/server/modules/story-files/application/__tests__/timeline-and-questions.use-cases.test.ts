import { PermissionDeniedError } from "@/server/platform/errors/application-errors";
import { StoryFile } from "../../domain/story-file";
import { TimelineEvent } from "../../domain/timeline-event";
import { AddKeyQuestion, DeleteKeyQuestion, ReorderKeyQuestions, UpdateKeyQuestion } from "../key-questions.use-cases";
import { AddTimelineEvent, DeleteTimelineEvent, MoveTimelineEvent, UpdateTimelineEvent } from "../timeline.use-cases";
import { publishedArticle } from "./fakes/in-memory-story-files";
import { editor, storyFilesKit, type StoryFilesKit, writer } from "./story-files-test-kit";

const timelineDeps = (kit: StoryFilesKit) => [kit.files, kit.events, kit.reader, kit.after, kit.audit, kit.tx, kit.clock] as const;
const questionDeps = (kit: StoryFilesKit) => [kit.files, kit.questions, kit.articles, kit.reader, kit.after, kit.audit, kit.tx, kit.clock] as const;

async function file(kit: StoryFilesKit, isPublic = false) {
  const created = StoryFile.create({ id: "f-1", nameAr: "ملف", nameEn: "File", whereAr: "وين وصلنا", slug: "file", imageId: "m-1", createdBy: "u", now: kit.clock.now() });
  if (isPublic) created.makePublic(kit.clock.now());
  await kit.files.save(created);
  return created.props.id;
}

const add = (kit: StoryFilesKit) => new AddTimelineEvent(kit.ids, ...timelineDeps(kit));
const event = (eventDate: string, textAr = "حدث") => ({ eventDate, textAr, sourceAr: "مصدر" });

describe("timeline use cases (spec 05 §4)", () => {
  it("adds manual events at the end of their day, and refreshes a public file", async () => {
    const kit = storyFilesKit();
    const fileId = await file(kit, true);
    const first = await add(kit).execute(editor, fileId, event("2026-12-01"));
    const second = await add(kit).execute(editor, fileId, event("2026-12-01", "حدث ثان"));

    expect(first).toMatchObject({ kind: "manual", date: "2026-12-01", visibleIn: ["ar"], canMoveUp: false, canMoveDown: false });
    expect(second.canMoveUp).toBe(true);
    expect((await kit.events.findById(second.id))?.props.position).toBe(2);
    expect(kit.refresh.tags).toContain("story-file:f-1");
    await expect(add(kit).execute(writer, fileId, event("2026-12-01"))).rejects.toThrow(PermissionDeniedError);
  });

  it("moves an edited event to the end of its new day", async () => {
    const kit = storyFilesKit();
    const fileId = await file(kit);
    await add(kit).execute(editor, fileId, event("2026-12-02"));
    const moved = await add(kit).execute(editor, fileId, event("2026-12-01"));
    const updated = await new UpdateTimelineEvent(...timelineDeps(kit)).execute(editor, fileId, moved.id, { eventDate: "2026-12-02" });
    expect(updated).toMatchObject({ date: "2026-12-02", canMoveUp: true, canMoveDown: false });
    expect(kit.refresh.tags).toEqual([]);
  });

  it("edits a linked event's line, key and hidden, and refuses its date and source", async () => {
    const kit = storyFilesKit();
    const fileId = await file(kit);
    kit.articles.articles.set("a-1", publishedArticle("a-1", ["en"]));
    await kit.events.save(TimelineEvent.createLinked({ id: "e-linked", storyFileId: fileId, articleId: "a-1", position: 1, createdBy: "u", now: kit.clock.now() }));
    const update = new UpdateTimelineEvent(...timelineDeps(kit));

    const entry = await update.execute(editor, fileId, "e-linked", { textEn: "Custom line", isKey: true, isHidden: true });
    expect(entry).toMatchObject({ kind: "linked", date: "2026-12-03", textEn: "Custom line", headline: { en: "en title a-1" }, isKey: true, visibleIn: [] });
    await expect(update.execute(editor, fileId, "e-linked", { eventDate: "2026-12-01" })).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
      fieldErrors: { eventDate: ["linked"] },
    });
    await expect(update.execute(editor, fileId, "missing", { isKey: true })).rejects.toMatchObject({ code: "TIMELINE_EVENT_NOT_FOUND" });
  });

  it("moves within a day and refuses across days", async () => {
    const kit = storyFilesKit();
    const fileId = await file(kit);
    const a = await add(kit).execute(editor, fileId, event("2026-12-01", "أول"));
    const b = await add(kit).execute(editor, fileId, event("2026-12-01", "ثاني"));
    const move = new MoveTimelineEvent(...timelineDeps(kit));

    const timeline = await move.execute(editor, fileId, b.id, "up");
    expect(timeline.map((entry) => entry.id)).toEqual([b.id, a.id]);
    await expect(move.execute(editor, fileId, b.id, "up")).rejects.toMatchObject({ code: "TIMELINE_MOVE_NOT_ALLOWED" });
  });

  it("deletes a manual event and refuses a linked one", async () => {
    const kit = storyFilesKit();
    const fileId = await file(kit);
    const manual = await add(kit).execute(editor, fileId, event("2026-12-01"));
    await kit.events.save(TimelineEvent.createLinked({ id: "e-linked", storyFileId: fileId, articleId: "a-1", position: 1, createdBy: "u", now: kit.clock.now() }));
    const remove = new DeleteTimelineEvent(...timelineDeps(kit));

    await remove.execute(editor, fileId, manual.id);
    expect(await kit.events.findById(manual.id)).toBeNull();
    await expect(remove.execute(editor, fileId, "e-linked")).rejects.toMatchObject({ code: "TIMELINE_EVENT_IS_LINKED" });
  });
});

const question = (n: number) => ({ questionAr: `سؤال رقم ${n}؟`, answerAr: "جواب مباشر في جملة واحدة واضحة.", supportingArticleId: "a-1" });

describe("key question use cases (spec 05 §4)", () => {
  it("adds questions with the supporting article's languages and warnings", async () => {
    const kit = storyFilesKit();
    const fileId = await file(kit, true);
    kit.articles.articles.set("a-1", publishedArticle("a-1", ["en"]));
    const added = await new AddKeyQuestion(kit.ids, ...questionDeps(kit)).execute(editor, fileId, question(1));

    expect(added).toMatchObject({ position: 1, supportingArticle: { id: "a-1", publishedIn: ["en"] }, warnings: ["NO_LINK_IN_AR"] });
    expect(kit.refresh.tags).toContain("story-file:f-1");
  });

  it("refuses a ninth question, and an archived or unknown article", async () => {
    const kit = storyFilesKit();
    const fileId = await file(kit);
    kit.articles.articles.set("a-1", publishedArticle("a-1", ["ar"]));
    kit.articles.articles.set("a-old", { ...publishedArticle("a-old", ["ar"]), archived: true });
    const addQuestion = new AddKeyQuestion(kit.ids, ...questionDeps(kit));
    for (let n = 1; n <= 8; n += 1) await addQuestion.execute(editor, fileId, question(n));

    await expect(addQuestion.execute(editor, fileId, question(9))).rejects.toMatchObject({ code: "KEY_QUESTION_LIMIT" });
    await kit.questions.delete([...kit.questions.rows.keys()][0]!);
    await expect(addQuestion.execute(editor, fileId, { ...question(9), supportingArticleId: "a-old" })).rejects.toMatchObject({ code: "SUPPORTING_ARTICLE_NOT_USABLE" });
    await expect(addQuestion.execute(editor, fileId, { ...question(9), supportingArticleId: "a-none" })).rejects.toMatchObject({ code: "SUPPORTING_ARTICLE_NOT_USABLE" });
  });

  it("updates, reorders and deletes, renumbering the rest", async () => {
    const kit = storyFilesKit();
    const fileId = await file(kit);
    kit.articles.articles.set("a-1", publishedArticle("a-1", ["ar"]));
    const addQuestion = new AddKeyQuestion(kit.ids, ...questionDeps(kit));
    const one = await addQuestion.execute(editor, fileId, question(1));
    const two = await addQuestion.execute(editor, fileId, question(2));
    const three = await addQuestion.execute(editor, fileId, question(3));

    kit.clock.advance(60_000);
    const updated = await new UpdateKeyQuestion(...questionDeps(kit)).execute(editor, fileId, one.id, { answerAr: "جواب جديد مباشر وواضح للقارئ." });
    expect(updated.answerUpdatedAt).not.toBe(one.answerUpdatedAt);

    const reordered = await new ReorderKeyQuestions(...questionDeps(kit)).execute(editor, fileId, [three.id, one.id, two.id]);
    expect(reordered.map((q) => q.id)).toEqual([three.id, one.id, two.id]);
    await expect(new ReorderKeyQuestions(...questionDeps(kit)).execute(editor, fileId, [one.id])).rejects.toMatchObject({ code: "ORDER_MISMATCH" });

    await new DeleteKeyQuestion(...questionDeps(kit)).execute(editor, fileId, three.id);
    expect((await kit.questions.listForFile(fileId)).map((q) => [q.props.id, q.props.position])).toEqual([
      [one.id, 1],
      [two.id, 2],
    ]);
    await expect(new DeleteKeyQuestion(...questionDeps(kit)).execute(editor, fileId, three.id)).rejects.toMatchObject({ code: "KEY_QUESTION_NOT_FOUND" });
  });
});
