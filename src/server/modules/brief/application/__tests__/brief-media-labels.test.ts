import { describe, expect, it } from "vitest";
import { BriefDate } from "../../domain/brief-date";
import { DailyBrief } from "../../domain/daily-brief";
import { BriefMediaLabels } from "../brief-media-labels";
import { briefKit, NOW } from "./brief-test-kit";

describe("BriefMediaLabels (media \"Used in\", spec 06 Needs: media)", () => {
  it("names each brief in its own language with its date and links to its editor; unknown ids are left out", async () => {
    const k = briefKit();
    await k.briefs.save(DailyBrief.create({ id: "b-ar", language: "ar", briefDate: BriefDate.of("2026-12-02"), createdBy: "u-1", now: NOW }));
    await k.briefs.save(DailyBrief.create({ id: "b-en", language: "en", briefDate: BriefDate.of("2026-12-02"), createdBy: "u-1", now: NOW }));

    const labels = await new BriefMediaLabels(k.briefs).labels(["b-ar", "b-en", "b-missing", "b-ar"]);

    expect(labels.get("b-ar")).toEqual({ title: "الموجز · 2 ديسمبر 2026", href: "/dashboard/brief/b-ar" });
    expect(labels.get("b-en")).toEqual({ title: "Brief · Dec 2, 2026", href: "/dashboard/brief/b-en" });
    expect(labels.has("b-missing")).toBe(false);
  });
});
