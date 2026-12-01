import { describe, expect, it } from "vitest";
import { MovableClock } from "@/server/platform/testing/fakes";
import { Media } from "../../domain/media";
import { FailStuckMedia, STUCK_PROCESSING_REASON } from "../fail-stuck-media.use-case";
import { InMemoryMediaRepository } from "./fakes/in-memory-media-repository";

const START = new Date("2026-12-01T10:00:00Z");

async function repoWith(...items: { id: string; minutesAgo: number; ready?: boolean }[]) {
  const repo = new InMemoryMediaRepository();
  for (const item of items) {
    const created = new Date(START.getTime() - item.minutesAgo * 60_000);
    const media = Media.create({
      id: item.id, kind: "image", bucket: "public", originalKey: `originals/${item.id}/a.jpg`, originalFileName: "a.jpg",
      mimeType: "image/jpeg", bytes: 10, uploadedBy: "user-1", details: { credit: "Khaled" }, now: created,
    });
    if (item.ready) media.markReady({ width: 1, height: 1 }, created);
    await repo.save(media);
  }
  return repo;
}

describe("FailStuckMedia (nightly, and when a stuck file is opened)", () => {
  it("marks files stuck in processing as failed, with a reason the journalist can act on", async () => {
    const repo = await repoWith({ id: "old", minutesAgo: 30 }, { id: "fresh", minutesAgo: 1 }, { id: "done", minutesAgo: 30, ready: true });

    const { failed } = await new FailStuckMedia(repo, new MovableClock(START), 5 * 60_000).execute();

    expect(failed).toBe(1);
    expect((await repo.findById("old"))?.props).toMatchObject({ status: "failed", processingError: STUCK_PROCESSING_REASON });
    expect((await repo.findById("fresh"))?.props.status).toBe("processing");
    expect((await repo.findById("done"))?.props.status).toBe("ready");
  });
});
