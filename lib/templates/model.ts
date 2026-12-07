// /lib/templates/model.ts

import { TCData } from "@/lib/types";
import type { FieldKey } from "@/lib/fields";

// A template turns TCData into a renderer-agnostic layout of Word-like paragraphs
// (header included). Renderers (HTML preview/PNG, PDF, DOCX) draw any layout, so
// adding a template means adding one file here, not touching the renderers.

// Plain strings are labels/prose; { value } is filled-in data (the layout's value font)
export type Run = string | { value?: string };

// A column starting `at` mm from the left margin and ending where the next one starts
export interface Col {
	at: number;
	runs: Run[];
	align?: "left" | "center" | "right";
	leader?: boolean; // dotted line from the end of the text to the end of the column
}

export interface Para {
	runs: Run[];
	cols?: Col[];
	leader?: boolean; // dotted line after the first segment's text
	num?: string; // hanging number printed at the margin; the text starts at `left`
	left?: number; // left indent, mm
	align?: "center" | "justify" | "right"; // with columns, aligns the first segment within its box
	indent?: number; // first-line indent, mm
	size?: number; // pt (default: layout base)
	font?: FontKey; // default: layout base
	bold?: boolean;
	italic?: boolean;
	underline?: boolean;
	band?: "box" | "pill"; // white text on black
	line?: number; // line-spacing multiple of a single line (PAGE.lineFactor × size)
	height?: number; // exact line height, pt (overrides `line`)
	before?: number; // pt
	after?: number; // pt
	rule?: "solid" | "dashed"; // horizontal line under the paragraph
}

// Positioned picture (mm from the page's top-left); `frame` labels an empty placeholder box
export interface Img {
	src?: string;
	x: number;
	y: number;
	w: number;
	h: number;
	frame?: string;
	back?: boolean; // drawn on the back page instead of the front
}

export interface TCLayout {
	margin: { top: number; x: number }; // mm
	base: { font: FontKey; size: number; line: number; after: number };
	value: { font: FontKey; bold?: boolean };
	images: Img[];
	watermark?: string; // logo used for the watermark
	showWatermark: boolean;
	backPage: boolean; // extra page with the watermark only
	body: Para[];
}

export interface Template {
	name: string;
	version: number; // bump (and archive the old build) whenever the printed layout changes; saved TCs keep theirs
	qrX?: number; // left edge (mm) of the verification QR when the bottom-right corner is taken
	fields: FieldKey[]; // form inputs this template prints, in form order
	build: (data: TCData) => TCLayout;
}

// css: preview stack (installed font, then the bundled OFL lookalike); pdf: embedded family;
// docx: the font Word uses; ratio: (ascent + descent) / size of the PDF font, to centre tall lines
export const FONTS = {
	text: { css: '"Times New Roman", Times, serif', pdf: "Times-Roman", docx: "Times New Roman", ratio: 0.9 },
	value: { css: '"Courier New", Courier, monospace', pdf: "Courier", docx: "Courier New", ratio: 0.79 },
	name: { css: 'FrankRuehl, "Frank Ruhl Libre", serif', pdf: "Frank Ruhl Libre", docx: "FrankRuehl", ratio: 1.291 },
	serif: { css: 'Cambria, Caladea, serif', pdf: "Caladea", docx: "Cambria", ratio: 1.15 },
	sans: { css: "Calibri, Carlito, sans-serif", pdf: "Carlito", docx: "Calibri", ratio: 1.221 },
} as const;
export type FontKey = keyof typeof FONTS;

export const PAGE = {
	rule: 0.75, // pt; a rule's border is taken out of the space after it, so lines below don't shift
	width: 210,
	height: 297,
	watermark: { cx: 105, cy: 152.25, size: 101.6, opacity: 0.22 },
	lineFactor: 1.2, // single line = 1.2 × font size (16.8pt at 14pt, measured from the sample in Word)
};

// Resolved line metrics shared by all renderers
export function metrics(p: Para, l: TCLayout) {
	const size = p.size ?? l.base.size;
	return {
		size,
		font: p.font ?? l.base.font,
		lineHeight: p.height ?? (p.line ?? l.base.line) * size * PAGE.lineFactor,
		before: p.before ?? 0,
		after: p.after ?? l.base.after,
		left: p.left ?? 0,
	};
}

// A paragraph's segments as [at, end) boxes in mm from the left margin
export function segments(p: Para, l: TCLayout) {
	const width = PAGE.width - 2 * l.margin.x;
	const segs: Col[] = [{ at: p.left ?? 0, runs: p.runs, leader: p.leader }, ...(p.cols ?? [])];
	return segs.map((s, i) => ({ ...s, end: segs[i + 1]?.at ?? width }));
}

// Filled-in value; blank when missing (leaders then show an empty line)
export const v = (value?: string | number | null): Run => ({ value: value || value === 0 ? String(value) : "" });
