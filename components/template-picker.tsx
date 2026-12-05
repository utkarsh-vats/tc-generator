// /components/template-picker.tsx

import { useDeferredValue } from "react";
import { TEMPLATES, TemplateId, PAGE } from "@/lib/templates";
import { TCData } from "@/lib/types";
import { TCPage } from "@/components/tc-page";

const THUMB = 116; // px, card preview width
const SCALE = THUMB / ((PAGE.width * 96) / 25.4); // A4 width in CSS px → thumbnail (transform, not zoom: Safari zoom keeps text full size)

// Template cards with live miniature previews of the current data; optional "suggest" card
export function TemplatePicker(props: {
	label: string;
	value?: string;
	data: TCData;
	onChange: (id: TemplateId) => void;
	onSuggest?: () => void;
}) {
	// Miniatures re-render after typing settles, keeping the form responsive
	const data = useDeferredValue(props.data);
	const card = "flex flex-col items-center gap-2 rounded-lg border-2 p-2 w-[136px] transition-colors";

	return (
		<div className="flex flex-col">
			<label className="block text-sm font-medium text-slate-700 mb-1">{props.label}</label>
			<div className="flex flex-wrap gap-3">
				{Object.entries(TEMPLATES).map(([id, t]) => {
					const selected = id === props.value;
					return (
						<button
							key={id}
							type="button"
							aria-pressed={selected}
							onClick={() => props.onChange(id as TemplateId)}
							className={`${card} ${selected ? "border-blue-600 bg-blue-50" : "border-slate-200 bg-white hover:border-slate-400"}`}
						>
							<div
								className="overflow-hidden rounded border border-slate-200 bg-white pointer-events-none"
								style={{ width: THUMB, height: Math.round(THUMB * (PAGE.height / PAGE.width)) }}
							>
								<div style={{ transform: `scale(${SCALE})`, transformOrigin: "top left" }}>
									<TCPage layout={t.build(data)} />
								</div>
							</div>
							<span className="text-xs font-semibold text-slate-700 text-center leading-tight">{t.name}</span>
						</button>
					);
				})}
				{props.onSuggest && (
					<button
						type="button"
						onClick={props.onSuggest}
						className={`${card} justify-center border-dashed border-slate-300 bg-white text-slate-500 hover:border-blue-400 hover:text-blue-700`}
					>
						<span className="text-3xl leading-none">+</span>
						<span className="text-xs font-semibold text-center leading-tight">Suggest your TC format</span>
					</button>
				)}
			</div>
		</div>
	);
}
