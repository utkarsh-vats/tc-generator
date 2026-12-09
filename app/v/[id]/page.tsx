// /app/v/[id]/page.tsx

"use client";
import { use, useEffect, useState } from "react";
import { Brand } from "@/components/brand";
import { verifyCertificate, Verification } from "@/lib/certificates";
import { formatDateLong } from "@/lib/date-utils";

// Public verification page opened by the QR code: confirms the certificate exists and shows its key facts
export default function VerifyCertificatePage({ params }: { params: Promise<{ id: string }> }) {
	const { id } = use(params);
	const [result, setResult] = useState<Verification | "missing" | null>(null);

	useEffect(() => {
		verifyCertificate(id)
			.then((v) => setResult(v ?? "missing"))
			.catch((e) => {
				console.error("Verification failed:", e);
				setResult("missing");
			});
	}, [id]);

	const rows: [string, string | undefined][] =
		result && result !== "missing"
			? [
					["Student", result.student_name],
					["Admission no.", result.admission_number],
					["Class at leaving", result.class_at_leaving],
					["Date of leaving", result.date_of_leaving && formatDateLong(result.date_of_leaving)],
					["Date of issue", result.date_of_issue && formatDateLong(result.date_of_issue)],
					["School", result.school_name],
					["Saved on", formatDateLong(result.issued_at.slice(0, 10))],
				]
			: [];

	return (
		<div className="min-h-screen bg-slate-100 text-slate-800 flex items-start sm:items-center justify-center p-4">
			<meta name="robots" content="noindex" />
			<div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-sm p-6">
				<p className="text-xs font-bold tracking-wider text-slate-400 uppercase mb-4">
					<Brand className="hover:text-slate-600" /> · Verification
				</p>
				{result === null ? (
					<p className="text-sm text-slate-500">Checking…</p>
				) : result === "missing" ? (
					<>
						<h1 className="text-xl font-bold text-red-700 mb-2">✕ Not found</h1>
						<p className="text-sm text-slate-500">
							No certificate matches this code. It may have been deleted by the school, or the code is wrong.
						</p>
					</>
				) : (
					<>
						<h1 className="text-xl font-bold text-green-700 mb-1">✓ Certificate on record</h1>
						<p className="text-sm text-slate-500 mb-5">Compare these details with the printed certificate.</p>
						<dl className="divide-y divide-slate-100 text-sm">
							{rows
								.filter(([, v]) => v)
								.map(([k, v]) => (
									<div key={k} className="flex justify-between gap-4 py-2">
										<dt className="text-slate-500">{k}</dt>
										<dd className="font-semibold text-right">{v}</dd>
									</div>
								))}
						</dl>
						<p className="mt-5 text-xs text-slate-400 break-all">
							Fingerprint: {result.hash.slice(0, 16).match(/.{4}/g)?.join(" ")}
						</p>
					</>
				)}
			</div>
		</div>
	);
}
