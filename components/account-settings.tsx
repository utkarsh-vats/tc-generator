// /components/account-settings.tsx

"use client";
import { useEffect, useState } from "react";
import { InputGroup } from "@/components/ui/input-group";
import { PasswordFields } from "@/components/ui/password-fields";
import { getSupabase } from "@/lib/supabase";
import { changePassword, deleteAccount, errorMessage } from "@/lib/storage";

const CONFIRM_WORD = "DELETE";

// Account tab: who is signed in, sign out, change password, delete account
export function AccountSettings({ onSignedOut }: { onSignedOut: () => void }) {
	const [email, setEmail] = useState("");
	const [current, setCurrent] = useState("");
	const [password, setPassword] = useState("");
	const [confirm, setConfirm] = useState("");
	const [passwordMsg, setPasswordMsg] = useState<{ ok: boolean; text: string }>();
	const [deletePassword, setDeletePassword] = useState("");
	const [deleteWord, setDeleteWord] = useState("");
	const [deleteError, setDeleteError] = useState("");
	const [busy, setBusy] = useState<"" | "password" | "delete">("");

	useEffect(() => {
		getSupabase()
			.auth.getUser()
			.then(({ data }) => setEmail(data.user?.email ?? ""));
	}, []);

	const handleSignOut = async () => {
		await getSupabase().auth.signOut();
		onSignedOut();
	};

	const handleChangePassword = async () => {
		if (!current || !password) return setPasswordMsg({ ok: false, text: "Fill in your current and new password." });
		if (password !== confirm) return setPasswordMsg({ ok: false, text: "Passwords don't match." });
		setBusy("password");
		setPasswordMsg(undefined);
		try {
			await changePassword(current, password);
			setCurrent("");
			setPassword("");
			setConfirm("");
			setPasswordMsg({ ok: true, text: "Password updated." });
		} catch (e) {
			setPasswordMsg({ ok: false, text: errorMessage(e) });
		} finally {
			setBusy("");
		}
	};

	const handleDelete = async () => {
		setBusy("delete");
		setDeleteError("");
		try {
			await deleteAccount(deletePassword);
			onSignedOut();
		} catch (e) {
			setDeleteError(errorMessage(e));
			setBusy("");
		}
	};

	const button = "text-sm font-semibold px-4 py-2 rounded-md transition-colors disabled:opacity-50";

	return (
		<div className="space-y-8 max-w-md">
			<section className="space-y-3">
				<p className="text-sm text-slate-600">
					Signed in as <span className="font-semibold text-slate-800">{email || "…"}</span>
				</p>
				<button onClick={handleSignOut} className={`${button} bg-slate-200 hover:bg-slate-300 text-slate-700`}>
					Sign out
				</button>
			</section>

			<section className="space-y-4">
				<h3 className="font-bold">Change Password</h3>
				<InputGroup label="Current Password" type="password" value={current} onChange={setCurrent} required={true} />
				<PasswordFields label="New Password" password={password} confirm={confirm} onPassword={setPassword} onConfirm={setConfirm} />
				{passwordMsg && <p className={`text-sm ${passwordMsg.ok ? "text-green-700" : "text-red-700"}`}>{passwordMsg.text}</p>}
				<button onClick={handleChangePassword} disabled={busy !== ""} className={`${button} bg-blue-600 hover:bg-blue-700 text-white`}>
					{busy === "password" ? "Updating…" : "Update Password"}
				</button>
			</section>

			<section className="space-y-4 rounded-lg border border-red-200 bg-red-50 p-4">
				<h3 className="font-bold text-red-700">Delete Account</h3>
				<p className="text-sm text-slate-700">
					This permanently deletes your account, all your school profiles and logos, and any formats you suggested. It
					can&apos;t be undone.
				</p>
				<InputGroup label="Password" type="password" value={deletePassword} onChange={setDeletePassword} required={true} />
				<InputGroup label={`Type ${CONFIRM_WORD} to confirm`} value={deleteWord} onChange={setDeleteWord} required={true} />
				{deleteError && <p className="text-sm text-red-700">{deleteError}</p>}
				<button
					onClick={handleDelete}
					disabled={busy !== "" || !deletePassword || deleteWord !== CONFIRM_WORD}
					className={`${button} bg-red-600 hover:bg-red-700 text-white`}
				>
					{busy === "delete" ? "Deleting…" : "Delete My Account"}
				</button>
			</section>
		</div>
	);
}
