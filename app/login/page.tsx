// /app/login/page.tsx

"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Brand } from "@/components/brand";
import { InputGroup } from "@/components/ui/input-group";
import { PasswordFields } from "@/components/ui/password-fields";
import { getSupabase } from "@/lib/supabase";

type Mode = "signin" | "signup" | "reset" | "update";

const TITLES: Record<Mode, string> = {
	signin: "Sign In",
	signup: "Create Account",
	reset: "Reset Password",
	update: "Set New Password",
};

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
		// Read before the client consumes the link: a password-reset link signs the user in, so it must stay here
		const recovering = location.hash.includes("type=recovery") || new URLSearchParams(location.search).has("code");
		const auth = getSupabase().auth;
		// The password-reset email link lands here; switch to "set new password"
		const { data } = auth.onAuthStateChange((event) => {
			if (event === "PASSWORD_RECOVERY") setMode("update");
		});
		// Already signed in: go straight to the dashboard
		if (!recovering) auth.getSession().then(({ data: { session } }) => session && router.replace("/generate"));
		return () => data.subscription.unsubscribe();
	}, [router]);

	const choosingPassword = mode === "signup" || mode === "update";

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
		<div className="min-h-screen bg-slate-50 flex flex-col text-slate-800">
			<header className="bg-white border-b border-slate-200 px-4 sm:px-8 py-3 flex justify-between items-center gap-2">
				<Brand className="font-extrabold tracking-tight" />
				<Link href="/" className="text-sm font-semibold text-slate-500 hover:text-slate-800">
					← Home
				</Link>
			</header>
			<main className="grow flex items-center justify-center p-6">
				<form
					onSubmit={handleSubmit}
					className="bg-white rounded-xl shadow-sm border border-slate-200 p-8 w-full max-w-sm space-y-4"
				>
					<h1 className="text-2xl font-bold">{TITLES[mode]}</h1>
					{mode !== "update" && (
						<InputGroup label="Email" type="email" value={email} onChange={setEmail} required={true} />
					)}
					{mode === "signin" && (
						<InputGroup label="Password" type="password" value={password} onChange={setPassword} required={true} />
					)}
					{choosingPassword && (
						<PasswordFields
							label={mode === "update" ? "New Password" : "Password"}
							password={password}
							confirm={confirm}
							onPassword={setPassword}
							onConfirm={setConfirm}
						/>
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
			</main>
		</div>
	);
}
