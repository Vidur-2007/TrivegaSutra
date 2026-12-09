import type { Metadata, Viewport } from "next";
import {
  Atkinson_Hyperlegible,
  Instrument_Serif,
  Inter_Tight,
  Noto_Sans_Devanagari,
  Noto_Sans_Telugu,
  Space_Mono,
} from "next/font/google";
import { Providers } from "@/components/site/Providers";
import { SiteHeader } from "@/components/site/SiteHeader";
import { Tour } from "@/components/tour/Tour";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SkipLink } from "@/components/site/SkipLink";
import "./globals.css";

const serif = Instrument_Serif({ weight: "400", style: ["normal", "italic"], subsets: ["latin"], variable: "--font-instrument-serif", display: "swap" });
const sans = Inter_Tight({ subsets: ["latin"], variable: "--font-inter-tight", display: "swap" });
const mono = Space_Mono({ weight: ["400", "700"], subsets: ["latin"], variable: "--font-space-mono", display: "swap" });
const deva = Noto_Sans_Devanagari({ subsets: ["devanagari"], variable: "--font-noto-deva", display: "swap" });
const telu = Noto_Sans_Telugu({ subsets: ["telugu"], variable: "--font-noto-telu", display: "swap" });
const easy = Atkinson_Hyperlegible({ weight: ["400", "700"], subsets: ["latin"], variable: "--font-atkinson", display: "swap", preload: false });

export const metadata: Metadata = {
  title: "TRIVEGA SUTRA — The Intelligence Behind Every Event",
  description: "Three minds in motion, one vision in perfection. Three AI agents plan, check and fix your event's schedule, budget and checklist.",
};

export const viewport: Viewport = {
  themeColor: "#0E1424",
  width: "device-width",
  initialScale: 1,
};

/** Applies saved language and accessibility settings before first paint (no flash). */
const bootScript = `(function(){try{var d=document.documentElement;var a=(JSON.parse(localStorage.getItem('tv-a11y')||'{}').state)||{};d.dataset.textSize=String(a.textSize||100);if(a.highContrast)d.dataset.contrast='high';if(a.motion&&a.motion!=='system')d.dataset.motion=a.motion==='reduce'?'reduced':'full';if(a.easyFont)d.dataset.font='easy';if(a.simpleView)d.dataset.view='simple';var l=((JSON.parse(localStorage.getItem('tv-lang')||'{}').state)||{}).lang;if(l==='hi'||l==='te'){d.lang=l;d.dataset.lang=l;}}catch(e){}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-text-size="100"
      suppressHydrationWarning
      className={`${serif.variable} ${sans.variable} ${mono.variable} ${deva.variable} ${telu.variable} ${easy.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
      </head>
      <body className="flex min-h-full flex-col bg-navy text-ivory">
        <Providers>
          <SkipLink />
          <SiteHeader />
          <main id="main" tabIndex={-1} className="flex flex-1 flex-col outline-none">
            {children}
          </main>
          <SiteFooter />
          <Tour />
        </Providers>
      </body>
    </html>
  );
}
