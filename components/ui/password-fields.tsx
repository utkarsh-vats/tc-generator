// /components/ui/password-fields.tsx

import { InputGroup } from "./input-group";

const LEVELS = [
	{ label: "Weak", color: "bg-red-500" },
	{ label: "Fair", color: "bg-orange-500" },
	{ label: "Good", color: "bg-yellow-500" },
	{ label: "Strong", color: "bg-green-600" },
];

// 1–4: length, mixed case, digits, symbols, and extra length each add a point
function strength(p: string): number {
	const score = [p.length >= 8, /[a-z]/.test(p) && /[A-Z]/.test(p), /\d/.test(p), /[^A-Za-z0-9]/.test(p), p.length >= 12].filter(Boolean).length;
	return Math.min(Math.max(score - 1, 1), 4);
}

// New password with a strength meter and a confirmation field
export function PasswordFields(props: {
	label?: string;
	password: string;
	confirm: string;
	onPassword: (val: string) => void;
	onConfirm: (val: string) => void;
}) {
	const level = strength(props.password);
	return (
		<>
			<InputGroup label={props.label ?? "Password"} type="password" value={props.password} onChange={props.onPassword} required={true} />
			{props.password && (
				<div>
					<div className="flex gap-1">
						{LEVELS.map((l, i) => (
							<div key={l.label} className={`h-1.5 flex-1 rounded-full ${i < level ? LEVELS[level - 1].color : "bg-slate-200"}`} />
						))}
					</div>
					<p className="mt-1 text-xs text-slate-500">
						{LEVELS[level - 1].label}
						{level < 4 && " · use 12+ characters with upper and lower case, a number and a symbol"}
					</p>
				</div>
			)}
			<InputGroup
				label="Confirm Password"
				type="password"
				value={props.confirm}
				onChange={props.onConfirm}
				required={true}
				error={props.confirm && props.confirm !== props.password ? "Passwords don't match." : undefined}
			/>
		</>
	);
}
