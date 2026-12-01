// /lib/export/docx.ts

import {
	AlignmentType,
	BorderStyle,
	Document,
	HorizontalPositionAlign,
	HorizontalPositionRelativeFrom,
	ImageRun,
	IFloating,
	NoBreakHyphen,
	Packer,
	Paragraph,
	Tab,
	TabStopType,
	TextRun,
	TextWrappingSide,
	TextWrappingType,
	VerticalPositionAlign,
	VerticalPositionRelativeFrom,
} from "docx";
import { Para, Run, PAGE, FONTS } from "@/lib/templates";
import type { Rendered } from ".";

const twip = (mm: number) => Math.round((mm * 1440) / 25.4);
const px = (mm: number) => Math.round((mm * 96) / 25.4);
const emu = (mm: number) => Math.round(mm * 36000);
const half = (pt: number) => pt * 2; // run sizes are half-points
const pt20 = (pt: number) => Math.round(pt * 20); // spacing is in twentieths of a point
const { header: H, logo: L, watermark: W, size: S } = PAGE;

const image = (data: string, size: number, floating: IFloating) =>
	new ImageRun({ type: "png", data, transformation: { width: px(size), height: px(size) }, floating });

// Watermark centred on the margin box, as in the sample
const watermark = (data: string) =>
	image(data, W.size, {
		horizontalPosition: { relative: HorizontalPositionRelativeFrom.MARGIN, align: HorizontalPositionAlign.CENTER },
		verticalPosition: { relative: VerticalPositionRelativeFrom.MARGIN, align: VerticalPositionAlign.CENTER },
		behindDocument: true,
	});

const runs = (rs: Run[], style: { bold?: boolean; underline?: boolean } = {}) =>
	rs.map((r) =>
		typeof r === "string"
			? new TextRun({ text: r, bold: style.bold, underline: style.underline ? {} : undefined })
			: new TextRun({
					font: FONTS.value,
					// Word wraps at plain hyphens; keep dates like 01-04-2024 on one line
					children: (r.value ?? "").split("-").flatMap((part, i) => (i ? [new NoBreakHyphen(), part] : [part])),
				}),
	);

const paragraph = (p: Para) =>
	new Paragraph({
		alignment: p.align === "center" ? AlignmentType.CENTER : p.align === "justify" ? AlignmentType.JUSTIFIED : AlignmentType.LEFT,
		indent: p.indent ? { firstLine: twip(p.indent) } : undefined,
		spacing: { line: Math.round((p.line ?? PAGE.defaults.line) * 240), after: pt20(p.after ?? PAGE.defaults.after) },
		tabStops: p.tab && [{ type: TabStopType.LEFT, position: twip(p.tab.at) }],
		children: [...runs(p.runs, p), ...(p.tab ? [new TextRun({ children: [new Tab()] }), ...runs(p.tab.runs)] : [])],
	});

// Header lines use exact heights measured from the sample
const exact = (pt: number, after = 0) => ({ line: pt20(pt), lineRule: "exact" as const, after: pt20(after) });

export function toDocx(items: Rendered[]): Promise<Blob> {
	const page = {
		size: { width: twip(PAGE.width), height: twip(PAGE.height) },
		margin: { top: twip(PAGE.marginTop), bottom: 0, left: twip(PAGE.marginX), right: twip(PAGE.marginX) },
	};
	const centre = AlignmentType.CENTER;

	return Packer.toBlob(
		new Document({
			styles: {
				default: {
					document: {
						run: { font: FONTS.text, size: half(S.text) },
						paragraph: { spacing: { line: 276, after: 200 } },
					},
				},
			},
			sections: items.flatMap(({ layout: l, logo, watermark: faded }) => [
				{
					properties: { page },
					children: [
						new Paragraph({
							alignment: centre,
							spacing: exact(H.name),
							children: [
								...(logo && l.showLogo
									? [
											// Square-wrapped crest, so the header lines centre beside it
											image(logo, L.size, {
												horizontalPosition: { relative: HorizontalPositionRelativeFrom.PAGE, offset: emu(L.x) },
												verticalPosition: { relative: VerticalPositionRelativeFrom.PAGE, offset: emu(L.y) },
												wrap: { type: TextWrappingType.SQUARE, side: TextWrappingSide.BOTH_SIDES },
												margins: { right: emu(L.textFrom + PAGE.marginX - L.x - L.size) },
												behindDocument: false,
											}),
										]
									: []),
								...(faded && l.showWatermark ? [watermark(faded)] : []),
								new TextRun({ text: l.school.name, font: FONTS.name, bold: true, size: half(S.name) }),
							],
						}),
						...(l.school.band
							? [
									new Paragraph({
										alignment: centre,
										spacing: exact(H.band),
										children: [new TextRun({ text: l.school.band, size: half(S.band), color: "FFFFFF", highlight: "black" })],
									}),
								]
							: []),
						...(l.school.subtitle ? [new Paragraph({ alignment: centre, spacing: exact(H.band), children: [new TextRun(l.school.subtitle)] })] : []),
						...(l.school.address ?? "").split("\n").map(
							(line, i, all) =>
								new Paragraph({
									alignment: centre,
									spacing: exact(H.address, i === all.length - 1 ? H.addressAfter : 0),
									children: [new TextRun({ text: line, font: FONTS.address })],
								}),
						),
						new Paragraph({
							spacing: exact(H.rule, H.ruleAfter),
							border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "000000", space: 0 } },
							children: [],
						}),
						new Paragraph({
							alignment: centre,
							spacing: exact(H.title),
							children: [new TextRun({ text: l.title, bold: true, underline: {}, size: half(S.title) })],
						}),
						new Paragraph({ alignment: centre, spacing: exact(H.note, PAGE.defaults.after), children: [new TextRun(l.note ?? "")] }),
						...l.body.map(paragraph),
					],
				},
				...(l.backPage
					? [{ properties: { page }, children: [new Paragraph({ children: faded ? [watermark(faded)] : [] })] }]
					: []),
			]),
		}),
	);
}
