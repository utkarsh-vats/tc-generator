// /components/ui/tabbed-dialog.tsx

import { ReactNode } from "react";

export interface DialogTab {
	id: string;
	label: string;
	content: ReactNode;
}

// Modal with tabs down the left (across the top on small screens); omit onClose to make it mandatory
export function TabbedDialog(props: { title: string; tabs: DialogTab[]; active: string; onTab: (id: string) => void; onClose?: () => void }) {
	const current = props.tabs.find((t) => t.id === props.active) ?? props.tabs[0];
	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
			<div className="bg-white rounded-xl shadow-2xl max-w-5xl w-full h-[90vh] flex flex-col sm:flex-row overflow-hidden text-slate-800">
				<nav className="sm:w-52 shrink-0 bg-slate-50 border-b sm:border-b-0 sm:border-r border-slate-200 p-3 flex sm:flex-col gap-1 overflow-x-auto">
					<p className="hidden sm:block px-3 py-2 text-xs font-bold uppercase tracking-wider text-slate-400">{props.title}</p>
					{props.tabs.map((t) => (
						<button
							key={t.id}
							onClick={() => props.onTab(t.id)}
							className={`text-left text-sm font-semibold px-3 py-2 rounded-md whitespace-nowrap transition-colors ${
								t.id === current.id ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-200"
							}`}
						>
							{t.label}
						</button>
					))}
				</nav>
				<div className="flex-1 overflow-y-auto p-6 sm:p-8">
					<div className="flex justify-between items-center mb-6">
						<h2 className="text-xl font-bold">{current.label}</h2>
						{props.onClose && (
							<button onClick={props.onClose} aria-label="Close" className="text-slate-400 hover:text-slate-600 font-bold text-xl">
								X
							</button>
						)}
					</div>
					{current.content}
				</div>
			</div>
		</div>
	);
}
