import { IBM_Plex_Sans_Arabic, Noto_Naskh_Arabic, Readex_Pro, Source_Serif_4 } from "next/font/google";

// Self-hosted by next/font (ADR 003). Variables are mapped to font tokens in styles/index.css.
// Preload is disabled so pages do not eagerly download all subsets/weights of every font over slow 4G;
// the browser fetches only the unicode-range and weight actually used by the active locale.
export const readexPro = Readex_Pro({ subsets: ["arabic", "latin"], weight: ["500", "700"], variable: "--font-readex-pro", display: "swap", preload: false });
export const ibmPlexArabic = IBM_Plex_Sans_Arabic({ subsets: ["arabic", "latin"], weight: ["400", "600", "700"], variable: "--font-ibm-plex-arabic", display: "swap", preload: false });
export const notoNaskhArabic = Noto_Naskh_Arabic({ subsets: ["arabic"], weight: ["400", "600"], variable: "--font-noto-naskh-arabic", display: "swap", preload: false });
export const sourceSerif = Source_Serif_4({ subsets: ["latin"], weight: ["400", "600"], variable: "--font-source-serif", display: "swap", preload: false });

export const fontVariables = [readexPro.variable, ibmPlexArabic.variable, notoNaskhArabic.variable, sourceSerif.variable].join(" ");
