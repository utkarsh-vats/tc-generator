// /components/tc-page.tsx

/* eslint-disable @next/next/no-img-element -- images are data URLs */
import { CSSProperties, Ref } from "react";
import { Para, Run, TCLayout, PAGE, FONTS, metrics, segments } from "@/lib/templates";

const mm = (n: number) => `${n}mm`;
const pt = (n: number) => `${n}pt`;
const W = PAGE.watermark;
const ALIGN = { left: "flex-start", center: "center", right: "flex-end" } as const;

function Runs({ runs, l }: { runs: Run[]; l: TCLayout }) {
	return runs.map((r, i) =>
		typeof r === "string" ? (
			r
		) : (
			// lineHeight 1: a value font with different metrics must not grow the line box
			<span key={i} style={{ fontFamily: FONTS[l.value.font].css, fontWeight: l.value.bold ? "bold" : undefined, lineHeight: 1 }}>
				{r.value}
			</span>
		),
	);
}

function Paragraph({ p, l }: { p: Para; l: TCLayout }) {
	const m = metrics(p, l);
	const box: CSSProperties = {
		position: "relative",
		fontFamily: FONTS[m.font].css,
		fontSize: pt(m.size),
		lineHeight: pt(m.lineHeight),
		minHeight: pt(m.lineHeight),
		marginTop: pt(m.before),
		marginBottom: pt(m.after - (p.rule ? PAGE.rule : 0)),
		fontWeight: p.bold ? "bold" : undefined,
		fontStyle: p.italic ? "italic" : undefined,
		textDecoration: p.underline ? "underline" : undefined,
		borderBottom: p.rule && `${PAGE.rule}pt ${p.rule} black`,
		whiteSpace: "pre-wrap",
	};
	const num = p.num && <span style={{ position: "absolute", left: 0 }}>{p.num}</span>;
	const content = (runs: Run[]) =>
		p.band ? (
			<span className={`bg-black text-white ${{ box: "", pill: "rounded-full px-[0.7em] py-[0.15em]", squircle: "rounded-[0.3em] px-[0.5em] py-[0.1em]" }[p.band]}`}>
				<Runs runs={runs} l={l} />
			</span>
		) : (
			<Runs runs={runs} l={l} />
		);

	if (!p.cols && !p.leader)
		return (
			<p style={{ ...box, paddingLeft: mm(m.left), textAlign: p.align, textIndent: p.indent && mm(p.indent) }}>
				{num}
				{content(p.runs)}
			</p>
		);

	// Columns: each segment fills [at, end); a leader's dotted line sits on the text baseline
	const baseline = pt((m.lineHeight - m.size) / 2 + 0.2 * m.size);
	return (
		<div style={{ ...box, display: "flex" }}>
			{num}
			{segments(p, l).map((s, i) => {
				const align = i === 0 ? (p.align === "justify" ? undefined : p.align) : s.align;
				return (
					<div
						key={i}
						style={{
							marginLeft: i === 0 ? mm(s.at) : undefined,
							width: mm(s.end - s.at),
							flexShrink: 0,
							display: "flex",
							alignItems: "flex-end",
							justifyContent: ALIGN[align ?? "left"],
							textAlign: align,
						}}
					>
						<span>{content(s.runs)}</span>
						{s.leader && (
							<span style={{ flex: 1, minWidth: "2mm", marginLeft: "1pt", marginBottom: baseline, borderBottom: "1pt dotted black" }} />
						)}
					</div>
				);
			})}
		</div>
	);
}

// HTML renderer: live preview and PNG export. "back" is the reverse side (watermark and any `back` images).
export function TCPage({ layout: l, side = "front", ref }: { layout: TCLayout; side?: "front" | "back"; ref?: Ref<HTMLDivElement> }) {
	const watermark = l.watermark && (side === "back" || l.showWatermark);
	return (
		<div
			ref={ref}
			className="relative isolate overflow-hidden bg-white text-black"
			style={{
				width: mm(PAGE.width),
				height: mm(PAGE.height),
				padding: `${mm(l.margin.top)} ${mm(l.margin.x)} 0`,
				fontFamily: FONTS[l.base.font].css,
				fontSize: pt(l.base.size),
			}}
		>
			{watermark && (
				<img
					src={l.watermark}
					alt=""
					className="absolute -z-10 object-contain grayscale"
					style={{ left: mm(W.cx - W.size / 2), top: mm(W.cy - W.size / 2), width: mm(W.size), height: mm(W.size), opacity: W.opacity }}
				/>
			)}
			{l.images
				.filter((img) => !!img.back === (side === "back"))
				.map((img, i) => {
						const pos: CSSProperties = { left: mm(img.x), top: mm(img.y), width: mm(img.w), height: mm(img.h) };
						if (img.src) return <img key={i} src={img.src} alt="" className="absolute -z-10 object-contain" style={pos} />;
						return (
							img.frame && (
								<div
									key={i}
									className="absolute flex items-center justify-center text-center whitespace-pre-line border border-black text-slate-500"
									style={{ ...pos, fontSize: "9pt", lineHeight: 1.2 }}
								>
									{img.frame}
								</div>
							)
						);
				})}
			{side === "front" && l.body.map((p, i) => <Paragraph key={i} p={p} l={l} />)}
		</div>
	);
}
