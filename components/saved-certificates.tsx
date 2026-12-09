// /components/saved-certificates.tsx

"use client";
import { useState } from "react";
import { SavedCertificate, shareUrl, verifyUrl } from "@/lib/certificates";
import { templateAt } from "@/lib/templates";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const daysLeft = (iso: string) => Math.ceil((new Date(iso).getTime() - Date.now()) / 864e5);
const button = "text-sm font-semibold px-3 py-1.5 rounded-md transition-colors disabled:opacity-50";

// Saved certificates: open one to preview it; the open one shows copy, delete and share-link controls
export function SavedCertificates(props: {
	certs: SavedCertificate[];
	limit: number;
	openedId?: string;
	busy: boolean;
	onOpen: (c: SavedCertificate) => void;
	onCopy: (c: SavedCertificate) => void;
	onDelete: (c: SavedCertificate) => void;
	onShare: (c: SavedCertificate) => void;
	onUnshare: (c: SavedCertificate) => void;
}) {
	const [copied, setCopied] = useState(false);

	if (!props.certs.length)
		return (
			<p className="text-sm text-slate-500">
				No saved certificates yet. Fill in a student and press <b>Save</b> in the preview bar. You can keep up to {props.limit}.
			</p>
		);

	return (
		<div className="space-y-3">
			<p className="text-sm text-slate-500">
				{props.certs.length} of {props.limit} slots used. Saved certificates can&apos;t be edited: use <b>Copy to form</b>, save the corrected
				one, then delete the old one.
			</p>
			{props.certs.map((c) => {
				const { student, school } = c.data;
				const open = c.id === props.openedId;
				const shared = c.shareToken && c.shareExpiresAt && daysLeft(c.shareExpiresAt) > 0;
				return (
					<div key={c.id} className={`rounded-lg border ${open ? "border-blue-600 bg-blue-50/40" : "border-slate-200 bg-white"}`}>
						<button onClick={() => props.onOpen(c)} className="w-full text-left p-4 flex justify-between items-start gap-3">
							<div className="min-w-0">
								<p className="font-semibold truncate">{student.studentName || "Unnamed student"}</p>
								<p className="text-sm text-slate-500 truncate">
									{[student.classAtLeaving && `Class ${student.classAtLeaving}`, school.schoolName, `Saved ${day(c.createdAt)}`]
										.filter(Boolean)
										.join(" · ")}
								</p>
								<p className="text-xs text-slate-400 truncate">{templateAt(c.data.template)?.name ?? "Template no longer available"}</p>
							</div>
							<span
								className={`shrink-0 text-xs font-semibold px-2 py-1 rounded-full ${shared ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-500"}`}
							>
								{shared ? "Shared" : "Private"}
							</span>
						</button>

						{open && (
							<div className="border-t border-slate-200 p-4 space-y-3">
								{shared ? (
									<div className="space-y-2">
										<div className="flex gap-2">
											<input
												readOnly
												aria-label="Share link"
												value={shareUrl(c.shareToken!)}
												onFocus={(e) => e.target.select()}
												className="flex-1 min-w-0 px-3 py-1.5 border border-slate-300 rounded-md text-sm bg-white"
											/>
											<button
												onClick={() => navigator.clipboard.writeText(shareUrl(c.shareToken!)).then(() => setCopied(true))}
												onBlur={() => setCopied(false)}
												className={`${button} bg-blue-600 hover:bg-blue-700 text-white`}
											>
												{copied ? "Copied" : "Copy"}
											</button>
										</div>
										<p className="text-xs text-slate-500">
											Anyone with the link can view and download this certificate. Expires in {daysLeft(c.shareExpiresAt!)} day
											{daysLeft(c.shareExpiresAt!) === 1 ? "" : "s"}.
										</p>
										<div className="flex flex-wrap gap-2">
											<button disabled={props.busy} onClick={() => props.onShare(c)} className={`${button} bg-slate-200 hover:bg-slate-300 text-slate-700`}>
												New link
											</button>
											<button disabled={props.busy} onClick={() => props.onUnshare(c)} className={`${button} bg-slate-200 hover:bg-slate-300 text-slate-700`}>
												Stop sharing
											</button>
										</div>
									</div>
								) : (
									<button disabled={props.busy} onClick={() => props.onShare(c)} className={`${button} bg-blue-600 hover:bg-blue-700 text-white`}>
										Create share link (30 days)
									</button>
								)}
								<div className="flex flex-wrap gap-2 pt-1">
									<button onClick={() => props.onCopy(c)} className={`${button} bg-blue-50 hover:bg-blue-100 text-blue-700`}>
										Copy to form
									</button>
									<a href={verifyUrl(c.id)} target="_blank" rel="noreferrer" className={`${button} bg-slate-100 hover:bg-slate-200 text-slate-700`}>
										Verification page ↗
									</a>
									<button
										disabled={props.busy}
										onClick={() => props.onDelete(c)}
										className={`${button} ml-auto text-slate-500 hover:text-red-600 hover:bg-red-50`}
									>
										Delete
									</button>
								</div>
							</div>
						)}
					</div>
				);
			})}
		</div>
	);
}
