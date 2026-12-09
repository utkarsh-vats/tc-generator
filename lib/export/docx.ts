// /lib/export/docx.ts

import {
	AlignmentType,
	BorderStyle,
	Document,
	HorizontalPositionAlign,
	HorizontalPositionRelativeFrom,
	ImageRun,
	IFloating,
	LeaderType,
	NoBreakHyphen,
	Packer,
	Paragraph,
	Tab,
	TabStopType,
	TextRun,
	VerticalPositionAlign,
	VerticalPositionRelativeFrom,
} from "docx";
import { Para, Run, TCLayout, PAGE, FONTS, metrics, segments } from "@/lib/templates";
import type { Rendered } from ".";

const twip = (mm: number) => Math.round((mm * 1440) / 25.4);
const px = (mm: number) => Math.round((mm * 96) / 25.4);
const emu = (mm: number) => Math.round(mm * 36000);
const half = (pt: number) => Math.round(pt * 2); // run sizes are half-points
const pt20 = (pt: number) => Math.round(pt * 20); // spacing is in twentieths of a point
const W = PAGE.watermark;
const ALIGN = { center: AlignmentType.CENTER, justify: AlignmentType.JUSTIFIED, right: AlignmentType.RIGHT } as const;
const STOP = { left: TabStopType.LEFT, center: TabStopType.CENTER, right: TabStopType.RIGHT } as const;

const image = (data: string, w: number, h: number, floating: IFloating) =>
	new ImageRun({ type: "png", data, transformation: { width: px(w), height: px(h) }, floating });

// Watermark centred on the margin box, as in the sample
const watermark = (data: string) =>
	image(data, W.size, W.size, {
		horizontalPosition: { relative: HorizontalPositionRelativeFrom.MARGIN, align: HorizontalPositionAlign.CENTER },
		verticalPosition: { relative: VerticalPositionRelativeFrom.MARGIN, align: VerticalPositionAlign.CENTER },
		behindDocument: true,
	});

const tab = () => new TextRun({ children: [new Tab()] });

function runs(rs: Run[], p: Para, l: TCLayout) {
	const m = metrics(p, l);
	const style = {
		font: FONTS[m.font].docx,
		size: half(m.size),
		bold: p.bold,
		italics: p.italic,
		underline: p.underline ? {} : undefined,
		...(p.band ? { color: "FFFFFF", highlight: "black" as const } : {}),
	};
	// Bands are padded with no-break spaces, which (unlike plain spaces) take the black highlight
	const pad = p.band ? [new TextRun({ ...style, text: "\u00a0\u00a0" })] : [];
	const body = rs.flatMap((r) => {
		if (typeof r !== "string")
			return new TextRun({
				...style,
				font: FONTS[l.value.font].docx,
				bold: l.value.bold || p.bold,
				// Word wraps at plain hyphens; keep dates like 01-04-2024 on one line
				children: (r.value ?? "").split("-").flatMap((part, i) => (i ? [new NoBreakHyphen(), part] : [part])),
			});
		return r.split("\n").map((line, i) => new TextRun({ ...style, text: line, break: i ? 1 : 0 }));
	});
	return [...pad, ...body, ...pad];
}

function paragraph(p: Para, l: TCLayout) {
	const m = metrics(p, l);
	const segs = segments(p, l);
	const stops: { type: (typeof STOP)[keyof typeof STOP]; position: number; leader?: "dot" }[] = [];
	const children: TextRun[] = p.num ? [...runs([p.num], p, l), tab()] : [];

	if (p.cols || p.leader) {
		// Columns become tab stops; a segment's leader dots the tab that ends it
		segs.forEach((s, i) => {
			const align = (i === 0 ? (p.align === "justify" ? undefined : p.align) : s.align) ?? "left";
			if (i > 0 || align !== "left") {
				const position = align === "center" ? (s.at + s.end) / 2 : align === "right" ? s.end : s.at;
				stops.push({ type: STOP[align], position: twip(position), leader: segs[i - 1]?.leader ? LeaderType.DOT : undefined });
				children.push(tab());
			}
			children.push(...runs(s.runs, p, l));
		});
		const last = segs[segs.length - 1];
		if (last.leader) {
			stops.push({ type: STOP.right, position: twip(last.end), leader: LeaderType.DOT });
			children.push(tab());
		}
	} else {
		children.push(...runs(p.runs, p, l));
	}

	return new Paragraph({
		alignment: p.cols || p.leader || !p.align ? AlignmentType.LEFT : ALIGN[p.align],
		indent: { left: twip(m.left), hanging: p.num ? twip(m.left) : undefined, firstLine: p.indent ? twip(p.indent) : undefined },
		spacing: { before: pt20(m.before), after: pt20(m.after), line: pt20(m.lineHeight), lineRule: "exact" },
		tabStops: stops,
		border: p.rule && { bottom: { style: p.rule === "dashed" ? BorderStyle.DASHED : BorderStyle.SINGLE, size: 6, color: "000000", space: 1 } },
		children,
	});
}

// Expects images and the watermark already resolved to PNG data URLs (watermark faded)
export function toDocx(items: Rendered[]): Promise<Blob> {
	return Packer.toBlob(
		new Document({
			sections: items.flatMap(({ layout: l, watermark: faded }) => {
				const page = {
					size: { width: twip(PAGE.width), height: twip(PAGE.height) },
					margin: { top: twip(l.margin.top), bottom: 0, left: twip(l.margin.x), right: twip(l.margin.x) },
				};
				// Pictures float behind the text at their page positions, anchored in the first paragraph
				const pictures = (back: boolean) =>
					l.images.flatMap((img) =>
						img.src && !!img.back === back
							? [
									image(img.src, img.w, img.h, {
										horizontalPosition: { relative: HorizontalPositionRelativeFrom.PAGE, offset: emu(img.x) },
										verticalPosition: { relative: VerticalPositionRelativeFrom.PAGE, offset: emu(img.y) },
										behindDocument: true,
									}),
								]
							: [],
					);
				const body = l.body.map((p) => paragraph(p, l));
				return [
					{ properties: { page }, children: [new Paragraph({ spacing: { line: 1, lineRule: "exact" as const, after: 0 }, children: [...pictures(false), ...(faded && l.showWatermark ? [watermark(faded)] : [])] }), ...body] },
					...(l.backPage
						? [{ properties: { page }, children: [new Paragraph({ children: [...pictures(true), ...(faded ? [watermark(faded)] : [])] })] }]
						: []),
				];
			}),
		}),
	);
}
