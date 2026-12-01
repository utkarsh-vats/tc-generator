// /app/login/page.tsx

"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { InputGroup } from "@/components/ui/input-group";
import { getSupabase } from "@/lib/supabase";

type Mode = "signin" | "signup" | "reset" | "update";

const TITLES: Record<Mode, string> = {
	signin: "Sign In",
	signup: "Create Account",
	reset: "Reset Password",
	update: "Set New Password",
};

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

export default function LoginPage() {
	const router = useRouter();
	const [mode, setMode] = useState<Mode>("signin");
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [confirm, setConfirm] = useState("");
	const [error, setError] = useState("");
	const [message, setMessage] = useState("");
	const [busy, setBusy] = useState(false);

	useEffect(() => {
		// The password-reset email link lands here; switch to "set new password"
		const { data } = getSupabase().auth.onAuthStateChange((event) => {
			if (event === "PASSWORD_RECOVERY") setMode("update");
		});
		return () => data.subscription.unsubscribe();
	}, []);

	const choosingPassword = mode === "signup" || mode === "update";
	const level = strength(password);

	const switchTo = (next: Mode) => {
		setMode(next);
		setConfirm("");
		setError("");
		setMessage("");
	};

	const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		if (choosingPassword && password !== confirm) return setError("Passwords don't match.");
		setBusy(true);
		setError("");
		setMessage("");
		const auth = getSupabase().auth;
		try {
			if (mode === "signin") {
				const { error } = await auth.signInWithPassword({ email, password });
				if (error) throw error;
				router.replace("/generate");
			} else if (mode === "signup") {
				const { data, error } = await auth.signUp({
					email,
					password,
					options: { emailRedirectTo: `${location.origin}/generate` },
				});
				if (error) throw error;
				if (data.session) router.replace("/generate");
				else setMessage("Check your email to confirm your account, then sign in.");
			} else if (mode === "reset") {
				const { error } = await auth.resetPasswordForEmail(email, {
					redirectTo: `${location.origin}/login`,
				});
				if (error) throw error;
				setMessage("If an account exists for that email, a reset link is on its way.");
			} else {
				const { error } = await auth.updateUser({ password });
				if (error) throw error;
				router.replace("/generate");
			}
		} catch (err) {
			setError(err instanceof Error ? err.message : "Something went wrong.");
		} finally {
			setBusy(false);
		}
	};

	return (
		<div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 text-slate-800">
			<form
				onSubmit={handleSubmit}
				className="bg-white rounded-xl shadow-sm border border-slate-200 p-8 w-full max-w-sm space-y-4"
			>
				<h1 className="text-2xl font-bold">{TITLES[mode]}</h1>
				{mode !== "update" && (
					<InputGroup label="Email" type="email" value={email} onChange={setEmail} required={true} />
				)}
				{mode !== "reset" && (
					<InputGroup
						label={mode === "update" ? "New Password" : "Password"}
						type="password"
						value={password}
						onChange={setPassword}
						required={true}
					/>
				)}
				{choosingPassword && (
					<>
						{password && (
							<div>
								<div className="flex gap-1">
									{LEVELS.map((l, i) => (
										<div
											key={l.label}
											className={`h-1.5 flex-1 rounded-full ${i < level ? LEVELS[level - 1].color : "bg-slate-200"}`}
										/>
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
							value={confirm}
							onChange={setConfirm}
							required={true}
							error={confirm && confirm !== password ? "Passwords don't match." : undefined}
						/>
					</>
				)}
				{error && <p className="text-sm text-red-700">{error}</p>}
				{message && <p className="text-sm text-green-700">{message}</p>}
				<button
					disabled={busy}
					className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 rounded-lg shadow-sm transition-colors disabled:opacity-50"
				>
					{busy ? "Please wait…" : TITLES[mode]}
				</button>
				<div className="flex justify-between text-sm font-semibold">
					{mode === "signin" ? (
						<>
							<button type="button" onClick={() => switchTo("signup")} className="text-blue-700 hover:underline">
								Create account
							</button>
							<button type="button" onClick={() => switchTo("reset")} className="text-slate-500 hover:underline">
								Forgot password?
							</button>
						</>
					) : (
						mode !== "update" && (
							<button type="button" onClick={() => switchTo("signin")} className="text-blue-700 hover:underline">
								Back to sign in
							</button>
						)
					)}
				</div>
			</form>
		</div>
	);
}
