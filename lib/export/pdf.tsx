// /lib/export/pdf.tsx

/* eslint-disable jsx-a11y/alt-text -- react-pdf <Image> has no alt prop */

import { Document, Page, View, Text, Image, Font, pdf } from "@react-pdf/renderer";
import { Para, Run, PAGE, FONTS } from "@/lib/templates";
import type { Rendered } from ".";

const mm = (n: number) => (n * 72) / 25.4; // mm → pt
const { header: H, logo: L, watermark: W, size: S } = PAGE;

const origin = typeof location === "undefined" ? "" : location.origin;
Font.register({ family: FONTS.nameFallback, src: `${origin}/fonts/FrankRuhlLibre-Medium.ttf` });
Font.register({ family: FONTS.addressFallback, src: `${origin}/fonts/Caladea-Regular.ttf` });
Font.registerHyphenationCallback((word) => [word]);

const runs = (rs: Run[]) =>
	rs.length
		? rs.map((r, i) => (typeof r === "string" ? r : <Text key={i} style={{ fontFamily: "Courier" }}>{r.value}</Text>))
		: " ";

function Paragraph({ p }: { p: Para }) {
	const line = p.line ?? PAGE.defaults.line;
	const box = { minHeight: line * PAGE.line, marginBottom: p.after ?? PAGE.defaults.after };
	const text = {
		fontSize: S.text, // lineHeight multiplies the element's own fontSize (default 18), not the inherited one
		lineHeight: (line * PAGE.line) / S.text,
		fontWeight: p.bold ? ("bold" as const) : ("normal" as const),
		textDecoration: p.underline ? ("underline" as const) : ("none" as const),
	};
	if (!p.tab)
		return (
			<Text style={{ ...box, ...text, textAlign: p.align ?? "left", textIndent: mm(p.indent ?? 0) }}>
				{runs(p.runs)}
			</Text>
		);
	return (
		<View style={{ ...box, flexDirection: "row" }}>
			<Text style={{ ...text, width: mm(p.tab.at) }}>{runs(p.runs)}</Text>
			<Text style={{ ...text, flex: 1 }}>{runs(p.tab.runs)}</Text>
		</View>
	);
}

const watermark = (src: string) => (
	<Image
		src={src}
		style={{ position: "absolute", left: mm(W.cx - W.size / 2), top: mm(W.cy - W.size / 2), width: mm(W.size), height: mm(W.size) }}
	/>
);

const page = { paddingTop: mm(PAGE.marginTop), paddingHorizontal: mm(PAGE.marginX), fontFamily: "Times-Roman", fontSize: S.text };

export function toPdf(items: Rendered[]): Promise<Blob> {
	return pdf(
		<Document>
			{items.flatMap(({ layout: l, logo, watermark: faded }, i) => [
				<Page key={i} size="A4" style={page}>
					{faded && l.showWatermark && watermark(faded)}
					{logo && l.showLogo && (
						<Image src={logo} style={{ position: "absolute", left: mm(L.x), top: mm(L.y), width: mm(L.size), height: mm(L.size) }} />
					)}
					<View style={logo && l.showLogo ? { marginLeft: mm(L.textFrom), minHeight: mm(L.minBlock) } : {}}>
						{/* The 40pt line is taller than its slot; absolute so it isn't dropped, centred as CSS does */}
						<View style={{ height: H.name }}>
							<Text style={{ position: "absolute", top: -7.5, left: 0, right: 0, fontFamily: FONTS.nameFallback, fontSize: S.name, textAlign: "center" }}>
								{l.school.name}
							</Text>
						</View>
						{l.school.band && (
							<Text style={{ fontSize: S.band, lineHeight: H.band / S.band, textAlign: "center" }}>
								<Text style={{ backgroundColor: "black", color: "white" }}>{l.school.band}</Text>
							</Text>
						)}
						{l.school.subtitle && <Text style={{ fontSize: S.text, lineHeight: H.band / S.text, textAlign: "center" }}>{l.school.subtitle}</Text>}
						<Text style={{ fontFamily: FONTS.addressFallback, fontSize: S.text, lineHeight: H.address / S.text, marginBottom: H.addressAfter, textAlign: "center" }}>
							{l.school.address}
						</Text>
					</View>
					<View style={{ height: H.rule, borderBottomWidth: 0.75, marginBottom: H.ruleAfter }} />
					<Text style={{ fontSize: S.title, lineHeight: H.title / S.title, fontWeight: "bold", textDecoration: "underline", textAlign: "center" }}>
						{l.title}
					</Text>
					<Text style={{ fontSize: S.text, lineHeight: H.note / S.text, marginBottom: PAGE.defaults.after, textAlign: "center" }}>{l.note}</Text>
					{l.body.map((p, j) => (
						<Paragraph key={j} p={p} />
					))}
				</Page>,
				...(l.backPage ? [<Page key={`${i}-back`} size="A4">{faded && watermark(faded)}</Page>] : []),
			])}
		</Document>,
	).toBlob();
}
