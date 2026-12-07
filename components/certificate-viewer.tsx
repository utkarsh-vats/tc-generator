// /components/certificate-viewer.tsx

"use client";
import { ReactNode, useRef, useState } from "react";
import { FitWidth } from "@/components/fit-width";
import { TCPage } from "@/components/tc-page";
import { downloadTC, FORMATS, Format } from "@/lib/export";
import { PAGE, TCLayout } from "@/lib/templates";

// Certificate preview fitted to its column, under a sticky bar with a title, extra actions, the format toggle and Download.
// Used for the live preview, saved certificates and the public share page.
export function CertificateViewer(props: { layout: TCLayout; title: ReactNode; fileName: string; actions?: ReactNode }) {
	const [format, setFormat] = useState<Format>("PDF");
	const [downloading, setDownloading] = useState(false);
	const front = useRef<HTMLDivElement>(null);
	const back = useRef<HTMLDivElement>(null);

	const download = async () => {
		setDownloading(true);
		try {
			const nodes = [front.current, back.current].filter((n) => n !== null);
			await downloadTC(format, [props.layout], nodes, props.fileName || "TC");
		} catch (e) {
			console.error("Download failed:", e);
			alert("Download failed. If the logo is a web link, try an uploaded image instead.");
		} finally {
			setDownloading(false);
		}
	};

	return (
		<>
			<div className="sticky top-0 z-10 bg-slate-200/90 backdrop-blur px-4 sm:px-8 py-3 flex flex-wrap justify-between items-center gap-3 border-b border-slate-300">
				<div className="text-sm min-w-0">{props.title}</div>
				<div className="flex flex-wrap items-center gap-3">
					{props.actions}
					<div className="flex rounded-lg border border-slate-300 overflow-hidden text-sm font-semibold">
						{FORMATS.map((f) => (
							<button
								key={f}
								onClick={() => setFormat(f)}
								className={`px-3 py-2 transition-colors ${format === f ? "bg-slate-800 text-white" : "bg-white text-slate-600 hover:bg-slate-100"}`}
							>
								{f}
							</button>
						))}
					</div>
					<button
						onClick={download}
						disabled={downloading}
						className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 px-6 rounded-lg shadow-sm whitespace-nowrap transition-colors disabled:opacity-50"
					>
						{downloading ? "Preparing…" : "Download ↓"}
					</button>
				</div>
			</div>
			<div className="p-4 sm:p-8">
				<FitWidth width={(PAGE.width * 96) / 25.4}>
					<div className="flex flex-col gap-8">
						<div className="shadow-2xl">
							<TCPage ref={front} layout={props.layout} />
						</div>
						{props.layout.backPage && (
							<div className="shadow-2xl">
								<TCPage ref={back} layout={props.layout} side="back" />
							</div>
						)}
					</div>
				</FitWidth>
			</div>
		</>
	);
}
