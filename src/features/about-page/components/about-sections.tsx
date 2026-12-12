import type { ReactNode } from "react";
import { Award, Briefcase } from "lucide-react";
import { RichText } from "@/shared/components/common/rich-text";
import type { AboutPageView } from "@/shared/contracts/about-page.contract";
import { yearRange } from "../lib/years";
import { IntroVideo } from "./intro-video";

/** A titled part of the About page (one `<h2>` each, so the page has real headings). */
export function AboutSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`${id}-title`} className="flex flex-col gap-4">
      <h2 id={`${id}-title`} className="font-display text-2xl font-bold">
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
    <AboutSection id="bio" title={labels.title}>
      {page.longBio.length > 0 ? (
        <div className="flex max-w-[680px] flex-col gap-4 text-lg leading-relaxed">
          {page.longBio.map((paragraph, index) => (
            <p key={index} className="whitespace-pre-line">
              <RichText runs={paragraph.content} />
            </p>
          ))}
        </div>
      ) : null}
      {page.specialities.length > 0 ? (
        <div className="flex flex-col gap-2">
          <h3 className="font-semibold">{labels.specialities}</h3>
          <ul className="flex flex-wrap gap-2">
            {page.specialities.map((speciality) => (
              <li key={speciality} className="rounded-full bg-primary-soft px-3 py-1 text-sm font-semibold text-primary">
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
        <div className="flex flex-col gap-3">
          <h3 className="flex items-center gap-2 font-semibold">
            <Briefcase className="size-4 text-primary" aria-hidden />
            {labels.experience}
          </h3>
          <ol className="flex flex-col gap-4 border-s-2 border-border ps-4">
            {page.experience.map((item, index) => (
              <li key={index} className="flex flex-col">
                <span className="font-semibold">{item.role}</span>
                <span className="text-muted-foreground">{item.organisation}</span>
                <span className="text-sm text-muted-foreground" dir="ltr">
                  {yearRange(item.fromYear, item.toYear, labels.present)}
                </span>
              </li>
            ))}
          </ol>
        </div>
      ) : null}
      {page.awards.length > 0 ? (
        <div className="flex flex-col gap-3">
          <h3 className="flex items-center gap-2 font-semibold">
            <Award className="size-4 text-primary" aria-hidden />
            {labels.awards}
          </h3>
          <ul className="flex flex-col gap-2">
            {page.awards.map((award, index) => (
              <li key={index} className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-2">
                <span>{award.name}</span>
                <span className="text-sm text-muted-foreground">{award.year}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </AboutSection>
  );
}

/** The personal opinion statement at the end of the About page (R-PAGE-02). */
export function OpinionStatement({ text }: { text: string }) {
  return <p className="rounded-lg border border-border bg-card p-4 text-muted-foreground">{text}</p>;
}
