import { IBM_Plex_Sans_Arabic, Noto_Naskh_Arabic, Readex_Pro, Source_Serif_4 } from "next/font/google";

// Self-hosted by next/font (ADR 003). Variables are mapped to font tokens in styles/index.css.
export const readexPro = Readex_Pro({ subsets: ["arabic", "latin"], weight: ["500", "700"], variable: "--font-readex-pro", display: "swap" });
export const ibmPlexArabic = IBM_Plex_Sans_Arabic({ subsets: ["arabic", "latin"], weight: ["400", "600", "700"], variable: "--font-ibm-plex-arabic", display: "swap" });
export const notoNaskhArabic = Noto_Naskh_Arabic({ subsets: ["arabic"], weight: ["400", "600"], variable: "--font-noto-naskh-arabic", display: "swap" });
export const sourceSerif = Source_Serif_4({ subsets: ["latin"], weight: ["400", "600"], variable: "--font-source-serif", display: "swap" });

export const fontVariables = [readexPro.variable, ibmPlexArabic.variable, notoNaskhArabic.variable, sourceSerif.variable].join(" ");
