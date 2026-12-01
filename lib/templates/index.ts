// /lib/templates/index.ts

import { TCData } from "@/lib/types";
import { slc } from "./slc";

// A template turns TCData into a renderer-agnostic layout of Word-like paragraphs.
// Renderers (HTML preview/PNG, PDF, DOCX) draw any layout, so adding a
// template means adding one file here, not touching the renderers.

// Plain strings are labels/prose; { value } is filled-in data (typewriter font)
export type Run = string | { value?: string };

export interface Para {
	runs: Run[];
	tab?: { at: number; runs: Run[] }; // second column starting `at` mm from the left margin
	align?: "center" | "justify";
	indent?: number; // first-line indent, mm
	line?: number; // line spacing multiple (default 1.15)
	after?: number; // space after, pt (default 10)
	bold?: boolean;
	underline?: boolean;
}

export interface TCLayout {
	school: { name: string; band?: string; subtitle?: string; address?: string };
	logo?: string; // used by the header and/or the watermark
	showLogo: boolean; // crest in the header
	showWatermark: boolean;
	backPage: boolean; // extra page with the watermark only
	title: string;
	note?: string;
	body: Para[];
}

export interface Template {
	name: string;
	build: (data: TCData) => TCLayout;
}

// Fonts as in the sample; web/PDF fall back to the bundled OFL lookalikes
export const FONTS = {
	name: "FrankRuehl",
	nameFallback: "Frank Ruhl Libre",
	address: "Cambria",
	addressFallback: "Caladea",
	text: "Times New Roman",
	value: "Courier New",
};

// Measured from the sample in Word: mm for positions/sizes, pt for type and line heights
export const PAGE = {
	width: 210,
	height: 297,
	marginTop: 7.5,
	marginX: 12.7,
	logo: { x: 8.94, y: 5.75, size: 34, textFrom: 33.4, minBlock: 34 }, // header text starts textFrom mm right of the margin; the rule stays below the logo
	watermark: { cx: 105, cy: 152.25, size: 101.6, opacity: 0.22 },
	size: { text: 14, name: 40, band: 16, title: 16 },
	header: { name: 36.6, band: 18.7, address: 19.3, addressAfter: 2.2, rule: 13.5, ruleAfter: 3.2, title: 18.1, note: 18.6 },
	line: 16.8, // one single-spaced 14pt line, pt
	defaults: { line: 1.15, after: 10 },
};

export const TEMPLATES = { slc } satisfies Record<string, Template>;
export type TemplateId = keyof typeof TEMPLATES;
