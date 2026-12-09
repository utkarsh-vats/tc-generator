// /app/c/[token]/page.tsx

"use client";
import { use, useEffect, useState } from "react";
import { Brand } from "@/components/brand";
import { CertificateViewer } from "@/components/certificate-viewer";
import { loadSharedCertificate, openCertificate, SavedCertificate } from "@/lib/certificates";
import { formatDateLong } from "@/lib/date-utils";
import { TCData } from "@/lib/types";
import { TCLayout } from "@/lib/templates";

type Shared = { cert: SavedCertificate; data: TCData; layout: TCLayout | null };

// Public share link: the full certificate with download, while the link is active (no sign-in needed)
export default function SharedCertificatePage({ params }: { params: Promise<{ token: string }> }) {
	const { token } = use(params);
	const [shared, setShared] = useState<Shared | "missing" | null>(null);

	useEffect(() => {
		loadSharedCertificate(token)
			.then(async (cert) => setShared(cert ? { cert, ...(await openCertificate(cert)) } : "missing"))
			.catch((e) => {
				console.error("Loading shared certificate failed:", e);
				setShared("missing");
			});
	}, [token]);

	return (
		<div className="min-h-screen bg-slate-200 text-slate-800 flex flex-col">
			<meta name="robots" content="noindex" />
			<header className="bg-white border-b border-slate-200 px-4 sm:px-8 py-3 flex flex-wrap justify-between items-center gap-2">
				<Brand className="font-extrabold tracking-tight" />
				{shared && shared !== "missing" && (
					<p className="text-sm text-slate-500">
						Shared by {shared.data.school.schoolName} · link expires {formatDateLong(shared.cert.shareExpiresAt!.slice(0, 10))}
					</p>
				)}
			</header>
			{shared === null ? (
				<p className="m-8 text-sm text-slate-500">Loading certificate…</p>
			) : shared === "missing" ? (
				<div className="m-8 max-w-md bg-white rounded-xl border border-slate-200 p-6">
					<h1 className="text-lg font-bold mb-2">Link not available</h1>
					<p className="text-sm text-slate-500">This share link has expired or was turned off. Ask the school for a new one.</p>
				</div>
			) : shared.layout ? (
				<CertificateViewer
					layout={shared.layout}
					fileName={shared.data.student.studentName}
					title={<span className="font-semibold">{shared.data.student.studentName}</span>}
				/>
			) : (
				<p className="m-8 text-sm text-slate-500">This certificate&apos;s template version is no longer available.</p>
			)}
		</div>
	);
}
