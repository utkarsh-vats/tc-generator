// /lib/export/pdf.tsx

/* eslint-disable jsx-a11y/alt-text -- react-pdf <Image> has no alt prop */

import { Document, Page, View, Text, Image, Font, pdf } from "@react-pdf/renderer";
import type { Style } from "@react-pdf/types";
import { Para, Run, TCLayout, PAGE, FONTS, metrics, segments } from "@/lib/templates";
import type { Rendered } from ".";

const mm = (n: number) => (n * 72) / 25.4; // mm → pt
const W = PAGE.watermark;

const font = (file: string) => `${typeof location === "undefined" ? "" : location.origin}/fonts/${file}`;
Font.register({ family: FONTS.name.pdf, src: font("FrankRuhlLibre-Medium.ttf") });
Font.register({ family: FONTS.serif.pdf, src: font("Caladea-Regular.ttf") });
Font.register({
	family: FONTS.sans.pdf,
	fonts: [
		{ src: font("Carlito-Regular.ttf") },
		{ src: font("Carlito-Bold.ttf"), fontWeight: "bold" },
		{ src: font("Carlito-Italic.ttf"), fontStyle: "italic" },
		{ src: font("Carlito-BoldItalic.ttf"), fontWeight: "bold", fontStyle: "italic" },
	],
});
Font.registerHyphenationCallback((word) => [word]);

const runs = (rs: Run[], l: TCLayout) =>
	rs.length
		? rs.map((r, i) =>
				typeof r === "string" ? (
					r
				) : (
					<Text key={i} style={{ fontFamily: FONTS[l.value.font].pdf, fontWeight: l.value.bold ? "bold" : "normal" }}>
						{r.value}
					</Text>
				),
			)
		: " ";

const ALIGN = { left: "flex-start", center: "center", justify: "flex-start", right: "flex-end" } as const;

function Paragraph({ p, l }: { p: Para; l: TCLayout }) {
	const m = metrics(p, l);
	const f = FONTS[m.font];
	// lineHeight multiplies the element's own fontSize (default 18), so every Text sets fontSize
	const text: Style = {
		fontFamily: f.pdf,
		fontSize: m.size,
		lineHeight: m.lineHeight / m.size,
		fontWeight: p.bold ? "bold" : "normal",
		fontStyle: p.italic ? "italic" : "normal",
		textDecoration: p.underline ? "underline" : "none",
	};
	const box: Style = {
		minHeight: m.lineHeight,
		marginTop: m.before,
		marginBottom: m.after - (p.rule ? PAGE.rule : 0),
		...(p.rule ? { borderBottomWidth: PAGE.rule, borderBottomStyle: p.rule, borderBottomColor: "black" } : {}),
	};
	const content = (rs: Run[]) =>
		p.band ? <Text style={{ backgroundColor: "black", color: "white" }}>{runs(rs, l)}</Text> : runs(rs, l);
	const num = p.num && <Text style={{ ...text, position: "absolute", left: 0 }}>{p.num}</Text>;

	// An exact-height line shorter than the font is dropped by react-pdf; position it absolutely, centred as CSS does
	if (p.height && !p.cols && !p.leader && m.lineHeight < m.size * f.ratio)
		return (
			<View style={{ ...box, height: m.lineHeight }}>
				<Text
					style={{ ...text, lineHeight: 1, position: "absolute", left: mm(m.left), right: 0, top: (m.lineHeight - m.size * f.ratio) / 2, textAlign: p.align ?? "left" }}
				>
					{content(p.runs)}
				</Text>
			</View>
		);

	// Rounded bands: a padded box, since an inline text background can't be rounded or padded. The box is
	// taller than the line (as in the preview), so it overflows absolutely; react-pdf drops text that doesn't fit.
	if ((p.band === "pill" || p.band === "squircle") && !p.cols && !p.leader) {
		const pill = p.band === "pill";
		const padding = m.size * (pill ? 0.15 : 0.1);
		const height = m.size * 1.15 + 2 * padding;
		return (
			<View style={{ ...box, height: m.lineHeight }}>
				<View
					style={{ position: "absolute", left: mm(m.left), right: 0, top: (m.lineHeight - height) / 2, flexDirection: "row", justifyContent: ALIGN[p.align ?? "left"] }}
				>
					<Text
						style={{
							...text,
							lineHeight: 1.15,
							color: "white",
							backgroundColor: "black",
							borderRadius: pill ? m.size : m.size * 0.3,
							paddingHorizontal: m.size * (pill ? 0.7 : 0.5),
							paddingVertical: padding,
						}}
					>
						{runs(p.runs, l)}
					</Text>
				</View>
			</View>
		);
	}

	if (!p.cols && !p.leader)
		return (
			<View style={box}>
				{num}
				<Text style={{ ...text, marginLeft: mm(m.left), textAlign: p.align ?? "left", textIndent: mm(p.indent ?? 0) }}>
					{content(p.runs)}
				</Text>
			</View>
		);

	// Columns: each segment fills [at, end); a leader's dotted line sits on the text baseline
	const baseline = (m.lineHeight - m.size) / 2 + 0.2 * m.size;
	return (
		<View style={{ ...box, flexDirection: "row" }}>
			{num}
			{segments(p, l).map((s, i) => {
				const align = (i === 0 ? (p.align === "justify" ? undefined : p.align) : s.align) ?? "left";
				return (
					<View
						key={i}
						style={{
							marginLeft: i === 0 ? mm(s.at) : 0,
							width: mm(s.end - s.at),
							flexDirection: "row",
							alignItems: "flex-end",
							justifyContent: align === "center" ? "center" : align === "right" ? "flex-end" : "flex-start",
						}}
					>
						<Text style={{ ...text, textAlign: align, flexShrink: 1 }}>{content(s.runs)}</Text>
						{s.leader && (
							<View style={{ flexGrow: 1, minWidth: 6, marginLeft: 1, marginBottom: baseline, borderBottomWidth: 1, borderBottomStyle: "dotted" }} />
						)}
					</View>
				);
			})}
		</View>
	);
}

const watermark = (src: string) => (
	<Image src={src} style={{ position: "absolute", left: mm(W.cx - W.size / 2), top: mm(W.cy - W.size / 2), width: mm(W.size), height: mm(W.size) }} />
);

// Expects images and the watermark already resolved to PNG data URLs (watermark faded)
const images = (l: Rendered["layout"], back: boolean) =>
	l.images.map(
		(img, j) =>
			img.src &&
			!!img.back === back && (
				<Image key={j} src={img.src} style={{ position: "absolute", left: mm(img.x), top: mm(img.y), width: mm(img.w), height: mm(img.h) }} />
			),
	);

export function toPdf(items: Rendered[]): Promise<Blob> {
	return pdf(
		<Document>
			{items.flatMap(({ layout: l, watermark: faded }, i) => [
				<Page
					key={i}
					size="A4"
					style={{ paddingTop: mm(l.margin.top), paddingHorizontal: mm(l.margin.x), fontFamily: FONTS[l.base.font].pdf, fontSize: l.base.size }}
				>
					{faded && l.showWatermark && watermark(faded)}
					{images(l, false)}
					{l.body.map((p, j) => (
						<Paragraph key={j} p={p} l={l} />
					))}
				</Page>,
				...(l.backPage ? [<Page key={`${i}-back`} size="A4">
							{faded && watermark(faded)}
							{images(l, true)}
						</Page>] : []),
			])}
		</Document>,
	).toBlob();
}
