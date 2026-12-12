import type { ReactNode } from "react";
import { RichText } from "@/shared/components/common/rich-text";
import type { AboutPageView } from "@/shared/contracts/about-page.contract";
import { yearRange } from "../lib/years";
import { IntroVideo } from "./intro-video";

/**
 * A titled part of the About page (one `<h2>` each, so the page has real headings). `quietTitle`: the
 * prototype shows the bio without a heading, so its heading is for screen readers only.
 */
export function AboutSection({ id, title, quietTitle = false, children }: { id: string; title: string; quietTitle?: boolean; children: ReactNode }) {
  return (
    <section aria-labelledby={`${id}-title`} className="flex flex-col gap-3.5">
      <h2 id={`${id}-title`} className={quietTitle ? "sr-only" : "font-display text-[1.2rem] font-bold"}>
        {title}
      </h2>
      {children}
    </section>
  );
}

type BioLabels = { title: string; specialities: string; video: { play: string; title: string; opensFrom: string } };

/** The long bio, the specialities and the intro video. */
export function AboutBio({ page, labels }: { page: AboutPageView; labels: BioLabels }) {
  return (
    <AboutSection id="bio" title={labels.title} quietTitle>
      {page.longBio.length > 0 ? (
        <div className="flex flex-col gap-4 text-[1.15rem] leading-[1.85]">
          {page.longBio.map((paragraph, index) => (
            <p key={index} className="whitespace-pre-line">
              <RichText runs={paragraph.content} />
            </p>
          ))}
        </div>
      ) : null}
      {page.specialities.length > 0 ? (
        <div className="flex flex-col gap-2">
          <h3 className="font-display text-[1.2rem] font-bold">{labels.specialities}</h3>
          <ul className="flex flex-wrap gap-1.5">
            {page.specialities.map((speciality) => (
              <li key={speciality} className="rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-semibold text-primary">
                {speciality}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {page.introVideo ? <IntroVideo video={page.introVideo} labels={labels.video} /> : null}
    </AboutSection>
  );
}

type ExperienceLabels = { title: string; experience: string; awards: string; present: string };

/** Experience as a timeline, newest first, then the awards. */
export function AboutExperience({ page, labels }: { page: AboutPageView; labels: ExperienceLabels }) {
  return (
    <AboutSection id="experience" title={labels.title}>
      {page.experience.length > 0 ? (
        // The prototype's timeline: a line with a ring per job, the years first, then "role · organisation".
        <ol aria-label={labels.experience} className="ms-1.5 border-s-2 border-border">
          {page.experience.map((item, index) => (
            <li key={index} className="relative ps-[18px] pb-[18px] before:absolute before:-start-[7px] before:top-1.5 before:size-3 before:rounded-full before:border-[3px] before:border-primary before:bg-card">
              <span className="block text-[0.78rem] text-muted-foreground" dir="ltr">
                {yearRange(item.fromYear, item.toYear, labels.present)}
              </span>
              <span className="font-semibold">{item.role}</span> · <span className="text-muted-foreground">{item.organisation}</span>
            </li>
          ))}
        </ol>
      ) : null}
      {page.awards.length > 0 ? (
        <ul aria-label={labels.awards} className="flex flex-wrap gap-1.5">
          {page.awards.map((award, index) => (
            <li key={index} className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
              {award.name} · {award.year}
            </li>
          ))}
        </ul>
      ) : null}
    </AboutSection>
  );
}

/**
 * The personal opinion statement at the end of the About page (R-PAGE-02), in the prototype's sand block.
 * `accent-strong` instead of the prototype's sand for the heading: sand on its soft background is 4.0:1.
 */
export function OpinionStatement({ text, note }: { text: string; note?: string }) {
  return (
    <section className="grid gap-2.5 rounded-lg border-s-4 border-accent bg-accent-soft px-[18px] py-4">
      <h2 className="font-display text-base font-bold text-accent-strong">{text}</h2>
      {note ? <p className="text-sm">{note}</p> : null}
    </section>
  );
}
