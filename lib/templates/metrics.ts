// /lib/templates/metrics.ts

// Text widths for templates that fit or wrap header lines themselves, so the preview, PDF and DOCX all break
// in the same places. Advance widths (per 1000 em) of ASCII 32–126, read with fontTools, taking the wider of
// each preview/Word font and its bundled PDF lookalike; other characters count as an average glyph.
import type { FontKey } from "./model";

const WIDTHS: Partial<Record<FontKey, number[]>> = {
	// FrankRuhlLibre-Medium.ttf (PDF); Windows' FrankRuehl (preview, Word) measures about 10% narrower
	name: "233,314,492,498,534,877,731,289,330,329,356,530,291,384,304,285,569,491,570,555,555,545,586,536,555,586,304,304,530,530,530,494,764,669,639,654,744,599,560,687,775,367,416,688,594,869,719,726,597,726,650,523,587,758,666,921,655,633,585,294,299,294,618,551,391,512,578,494,573,517,323,565,606,305,234,545,295,907,616,556,587,558,432,443,316,603,534,729,519,517,477,309,262,309,530"
		.split(",")
		.map(Number),
	// Per character, the wider of Cambria (preview, Word) and Caladea-Regular.ttf (PDF); Cambria's digits are wider
	serif: "220,286,393,619,506,890,688,237,382,382,427,554,205,332,206,490,554,554,554,554,554,554,554,554,554,554,264,264,554,554,554,422,885,623,611,562,662,575,537,611,696,343,307,630,537,888,693,653,568,653,621,496,593,687,604,921,571,570,538,350,490,350,554,371,285,488,547,441,555,488,313,494,554,278,266,525,271,832,558,531,556,547,414,430,338,552,504,774,483,504,455,387,316,387,712"
		.split(",")
		.map(Number),
};

const PT = 25.4 / 72; // mm per pt

// Width in mm of `text` set in `font` at `size` pt
export function textWidth(text: string, font: FontKey, size: number): number {
	const table = WIDTHS[font];
	if (!table) throw new Error(`No widths for font "${font}"`);
	let em = 0;
	for (const ch of text) {
		const c = ch.charCodeAt(0);
		em += (c >= 32 && c <= 126 ? table[c - 32] : 550) / 1000;
	}
	return em * size * PT;
}

// Splits text into lines no wider than `width` mm. Two lines are balanced, preferring a break after a comma;
// longer text wraps greedily.
export function wrapLines(text: string, font: FontKey, size: number, width: number): string[] {
	const fits = (s: string) => textWidth(s, font, size) <= width;
	const words = text.trim().split(/\s+/);
	if (fits(words.join(" "))) return [words.join(" ")];

	let best: { lines: string[]; score: number } | undefined;
	for (let i = 1; i < words.length; i++) {
		const lines = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
		if (!lines.every(fits)) continue;
		const score = Math.max(...lines.map((s) => textWidth(s, font, size))) * (lines[0].endsWith(",") ? 1 : 1.15);
		if (!best || score < best.score) best = { lines, score };
	}
	if (best) return best.lines;

	const lines: string[] = [];
	for (const word of words) {
		const last = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
		if (lines.length && fits(last)) lines[lines.length - 1] = last;
		else lines.push(word);
	}
	return lines;
}
