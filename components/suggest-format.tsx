// /components/suggest-format.tsx

"use client";
import { useState } from "react";
import { InputGroup } from "@/components/ui/input-group";
import { submitFormatSuggestion, errorMessage, SUGGESTION_TYPES, SUGGESTION_MAX_MB } from "@/lib/storage";

// Lets a school upload its own TC (PDF, DOCX or image) for us to turn into a template
export function SuggestFormat({ schoolId, onClose }: { schoolId?: string; onClose: () => void }) {
	const [file, setFile] = useState<File>();
	const [note, setNote] = useState("");
	const [busy, setBusy] = useState(false);
	const [sent, setSent] = useState(false);
	const [error, setError] = useState("");

	const handleSubmit = async () => {
		if (!file) return setError("Choose a file to upload.");
		if (file.size > SUGGESTION_MAX_MB * 1024 * 1024) return setError(`The file must be ${SUGGESTION_MAX_MB} MB or smaller.`);
		setBusy(true);
		setError("");
		try {
			await submitFormatSuggestion(file, note, schoolId);
			setSent(true);
		} catch (e) {
			setError(`Upload failed: ${errorMessage(e)}`);
		} finally {
			setBusy(false);
		}
	};

	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
			<div className="bg-white rounded-xl shadow-2xl p-8 max-w-lg w-full text-slate-800 space-y-4">
				<div className="flex justify-between items-center">
					<h2 className="text-xl font-bold">Suggest a TC Format</h2>
					<button onClick={onClose} className="text-slate-400 hover:text-slate-600 font-bold text-xl">
						X
					</button>
				</div>
				{sent ? (
					<p className="text-sm text-green-700">
						Thanks! We&apos;ve received your format and will let you know once it&apos;s available as a template.
					</p>
				) : (
					<>
						<p className="text-sm text-slate-600">
							Upload your school&apos;s certificate (PDF, DOCX, PNG, JPG or WEBP, up to {SUGGESTION_MAX_MB} MB) and
							we&apos;ll add it as a template.
						</p>
						<div className="flex flex-col">
							<label className="block text-sm font-medium text-slate-700 mb-1">
								File<span className="text-red-700">*</span>
							</label>
							<input
								type="file"
								accept={SUGGESTION_TYPES}
								onChange={(e) => setFile(e.target.files?.[0])}
								className="text-sm file:mr-3 file:px-3 file:py-2 file:rounded-md file:border-0 file:bg-slate-200 file:font-semibold file:text-slate-700 hover:file:bg-slate-300"
							/>
						</div>
						<InputGroup label="Note (optional)" value={note} onChange={setNote} placeholder="Anything we should know about this format" />
						{error && <p className="text-sm text-red-700">{error}</p>}
						<div className="flex justify-end">
							<button
								onClick={handleSubmit}
								disabled={busy}
								className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-6 rounded-md disabled:opacity-50"
							>
								{busy ? "Uploading…" : "Send Format"}
							</button>
						</div>
					</>
				)}
			</div>
		</div>
	);
}
