// /components/tc-page.tsx

/* eslint-disable @next/next/no-img-element -- logo is a user-supplied URL/data URL */
import { CSSProperties, Ref } from "react";
import { Para, Run, TCLayout, PAGE, FONTS } from "@/lib/templates";

const mm = (n: number) => `${n}mm`;
const pt = (n: number) => `${n}pt`;
const { header: H, logo: L, watermark: W } = PAGE;

function Runs({ runs }: { runs: Run[] }) {
	return runs.map((r, i) =>
		typeof r === "string" ? r : (
			<span key={i} style={{ fontFamily: `"${FONTS.value}", Courier, monospace` }}>
				{r.value}
			</span>
		),
	);
}

function Paragraph({ p }: { p: Para }) {
	const line = p.line ?? PAGE.defaults.line;
	const style: CSSProperties = {
		lineHeight: pt(line * PAGE.line),
		minHeight: pt(line * PAGE.line),
		marginBottom: pt(p.after ?? PAGE.defaults.after),
		textAlign: p.align,
		textIndent: p.indent && mm(p.indent),
		fontWeight: p.bold ? "bold" : undefined,
		textDecoration: p.underline ? "underline" : undefined,
	};
	if (!p.tab) return <p style={style}><Runs runs={p.runs} /></p>;
	return (
		<div style={{ ...style, display: "flex" }}>
			<span style={{ width: mm(p.tab.at), flexShrink: 0 }}><Runs runs={p.runs} /></span>
			<span><Runs runs={p.tab.runs} /></span>
		</div>
	);
}

// HTML renderer: live preview and PNG export. "back" is the watermark-only reverse side.
export function TCPage({ layout, side = "front", ref }: { layout: TCLayout; side?: "front" | "back"; ref?: Ref<HTMLDivElement> }) {
	const { school } = layout;
	const showWatermark = layout.logo && (side === "back" || layout.showWatermark);
	const headerLogo = layout.showLogo && layout.logo;

	return (
		<div
			ref={ref}
			className="relative isolate overflow-hidden bg-white text-black"
			style={{
				width: mm(PAGE.width),
				height: mm(PAGE.height),
				padding: `${mm(PAGE.marginTop)} ${mm(PAGE.marginX)} 0`,
				fontFamily: `"${FONTS.text}", Times, serif`,
				fontSize: pt(PAGE.size.text),
			}}
		>
			{showWatermark && (
				<img
					src={layout.logo}
					alt=""
					className="absolute -z-10 object-contain grayscale"
					style={{
						left: mm(W.cx - W.size / 2),
						top: mm(W.cy - W.size / 2),
						width: mm(W.size),
						height: mm(W.size),
						opacity: W.opacity,
					}}
				/>
			)}
			{side === "front" && (
				<>
					{headerLogo && (
						<img
							src={layout.logo}
							alt=""
							className="absolute -z-10 object-contain"
							style={{ left: mm(L.x), top: mm(L.y), width: mm(L.size), height: mm(L.size) }}
						/>
					)}
					<header className="text-center">
						{/* Header lines sit beside the logo; full-width centred without one */}
						<div style={headerLogo ? { marginLeft: mm(L.textFrom), minHeight: mm(L.minBlock) } : undefined}>
							<p
								className="whitespace-nowrap"
								style={{
									fontFamily: `"${FONTS.name}", "${FONTS.nameFallback}", serif`,
									fontSize: pt(PAGE.size.name),
									lineHeight: pt(H.name),
								}}
							>
								{school.name}
							</p>
							{school.band && (
								<p style={{ fontSize: pt(PAGE.size.band), lineHeight: pt(H.band) }}>
									<span className="bg-black text-white">{school.band}</span>
								</p>
							)}
							{school.subtitle && <p style={{ lineHeight: pt(H.band) }}>{school.subtitle}</p>}
							<p
								className="whitespace-pre-line"
								style={{
									fontFamily: `"${FONTS.address}", "${FONTS.addressFallback}", serif`,
									lineHeight: pt(H.address),
									marginBottom: pt(H.addressAfter),
								}}
							>
								{school.address}
							</p>
						</div>
						<div className="border-b border-black" style={{ height: pt(H.rule), marginBottom: pt(H.ruleAfter) }} />
						<p className="font-bold underline" style={{ fontSize: pt(PAGE.size.title), lineHeight: pt(H.title) }}>
							{layout.title}
						</p>
						<p style={{ lineHeight: pt(H.note), marginBottom: pt(PAGE.defaults.after) }}>{layout.note}</p>
					</header>
					{layout.body.map((p, i) => (
						<Paragraph key={i} p={p} />
					))}
				</>
			)}
		</div>
	);
}
