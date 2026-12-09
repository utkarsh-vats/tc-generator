// /components/app-shell.tsx

import { ReactNode } from "react";
import { Brand } from "@/components/brand";

export interface NavItem {
	id: string;
	label: string;
	group: string;
	disabled?: boolean;
}

// Dashboard frame: a fixed sidebar (top bar on small screens) with grouped navigation, and the active section beside it
export function AppShell(props: {
	nav: NavItem[];
	active: string;
	onNavigate: (id: string) => void;
	sidebarTop?: ReactNode;
	children: ReactNode;
}) {
	return (
		<div className="min-h-screen lg:h-screen flex flex-col lg:flex-row bg-slate-100 text-slate-800">
			<aside className="lg:w-60 shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col">
				<Brand
					onClick={() => props.onNavigate(props.nav[0].id)}
					className="px-4 pt-3 pb-2 lg:px-5 lg:pt-5 lg:pb-3 text-base lg:text-lg font-extrabold tracking-tight text-slate-900"
				/>
				{props.sidebarTop && (
					<div className="px-3 pb-3">{props.sidebarTop}</div>
				)}
				<nav className="flex lg:flex-col gap-1 px-3 pb-2 lg:pb-3 overflow-x-auto">
					{props.nav.map((item, i) => (
						<div key={item.id} className="contents">
							{item.group !== props.nav[i - 1]?.group && (
								<p className="hidden lg:block px-3 pt-4 pb-1 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
									{item.group}
								</p>
							)}
							<button
								onClick={() => props.onNavigate(item.id)}
								disabled={item.disabled}
								className={`text-left text-sm font-semibold px-3 py-2 rounded-md whitespace-nowrap transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
									item.id === props.active
										? "bg-blue-50 text-blue-700"
										: "text-slate-600 hover:bg-slate-100"
								}`}
							>
								{item.label}
							</button>
						</div>
					))}
				</nav>
			</aside>
			<main className="flex-1 min-w-0 lg:h-screen lg:overflow-y-auto">
				{props.children}
			</main>
		</div>
	);
}
