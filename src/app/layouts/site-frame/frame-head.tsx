import type { SiteFrameView } from "@/shared/contracts/site-frame.contract";
import { CONSENT_ATTRIBUTE } from "@/shared/lib/consent";
import { readingPreferencesScript } from "@/shared/lib/reading-preferences";
import { isHexColour, type ThemeTokens } from "@/shared/vocabulary/brand-colour";

function tokenRules(tokens: ThemeTokens): string {
  const values = [tokens.primary, tokens.primaryForeground, tokens.ring, tokens.primarySoft];
  // The tokens come from the settings: only plain hex colours ever reach the <style>.
  if (!values.every(isHexColour)) return "";
  return `--primary:${tokens.primary};--primary-foreground:${tokens.primaryForeground};--ring:${tokens.ring};--primary-soft:${tokens.primarySoft};`;
}

/** The brand colour for both themes and the before-paint theme and text size script (spec 08 §8.3). */
export function FrameHead({ frame }: { frame: SiteFrameView }) {
  const css = `:root{${tokenRules(frame.brandTokens.light)}}[data-theme="dark"]{${tokenRules(frame.brandTokens.dark)}}html[${CONSENT_ATTRIBUTE}] [data-consent-bar]{display:none}`;
  return (
    <>
      <style id="brand-tokens" dangerouslySetInnerHTML={{ __html: css }} />
      <noscript>
        <style>{"[data-consent-bar]{display:none}"}</style>
      </noscript>
      <script id="reading-preferences" dangerouslySetInnerHTML={{ __html: readingPreferencesScript(frame.defaultTheme) }} />
    </>
  );
}
