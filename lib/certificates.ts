// /lib/certificates.ts

// Saved certificates (DESIGN §4c): frozen JSON snapshots in public.certificates, with images
// copied to content-addressed storage paths so later edits never change an issued TC.

import QRCode from "qrcode";
import { TCData, SchoolInfo, StudentInfo, CertificateMeta } from "./types";
import { getSupabase } from "./supabase";
import { PAGE, TCLayout, templateAt, templateRef } from "./templates";

export const FREE_SAVED = 5; // free plan; the database enforces the user's own limit too

// The user's save limit: their profile's max_saved, or the free plan's when they have no profile row
export async function loadSaveLimit(): Promise<number> {
	const { data, error } = await getSupabase().from("profiles").select("max_saved").maybeSingle();
	if (error) throw error;
	return data?.max_saved ?? FREE_SAVED;
}

export interface Snapshot {
	v: 1;
	template: string; // "id@version"
	school: SchoolInfo; // schoolLogoUrl is a storage path ("logos/<uid>/<sha256>") or ""
	student: StudentInfo; // photo likewise ("photos/<uid>/<sha256>")
	meta: CertificateMeta;
}

export interface SavedCertificate {
	id: string;
	createdAt: string;
	data: Snapshot;
	hash: string;
	shareToken: string | null;
	shareExpiresAt: string | null;
}

type Row = { id: string; created_at: string; data: Snapshot; hash: string; share_token?: string | null; share_expires_at: string | null };

const fromRow = (r: Row): SavedCertificate => ({
	id: r.id,
	createdAt: r.created_at,
	data: r.data,
	hash: r.hash,
	shareToken: r.share_token ?? null,
	shareExpiresAt: r.share_expires_at,
});

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");

// Uploads a data-URL image to <bucket>/<uid>/<sha256>; identical content maps to the same path
async function storeImage(bucket: "logos" | "photos", uid: string, dataUrl: string): Promise<string> {
	if (!dataUrl.startsWith("data:")) return dataUrl; // already a storage path
	const blob = await (await fetch(dataUrl)).blob();
	const name = `${uid}/${hex(await crypto.subtle.digest("SHA-256", await blob.arrayBuffer()))}`;
	const { error } = await getSupabase().storage.from(bucket).upload(name, blob, { upsert: true, contentType: blob.type });
	if (error) throw error;
	return `${bucket}/${name}`;
}

// Storage path → data URL, so the renderers and exporters work unchanged
async function loadImage(path?: string): Promise<string> {
	if (!path || path.startsWith("data:")) return path ?? "";
	const [bucket, ...rest] = path.split("/");
	const { data, error } = await getSupabase().storage.from(bucket).download(rest.join("/"));
	if (error) throw error;
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => resolve(reader.result as string);
		reader.onerror = () => reject(reader.error);
		reader.readAsDataURL(data);
	});
}

export async function saveCertificate(tc: TCData, templateId: string): Promise<SavedCertificate> {
	const sb = getSupabase();
	const { data: { session } } = await sb.auth.getSession();
	if (!session) throw new Error("Not signed in");
	const uid = session.user.id;

	const data: Snapshot = {
		v: 1,
		template: templateRef(templateId),
		school: { ...tc.school, schoolLogoUrl: tc.school.schoolLogoUrl ? await storeImage("logos", uid, tc.school.schoolLogoUrl) : "" },
		student: { ...tc.student, photo: tc.student.photo ? await storeImage("photos", uid, tc.student.photo) : "" },
		meta: tc.meta,
	};
	const { data: row, error } = await sb
		.from("certificates")
		.insert({ school_id: tc.school.schoolID || null, data })
		.select()
		.single();
	if (error) throw error;
	return fromRow(row);
}

export async function loadCertificates(): Promise<SavedCertificate[]> {
	const { data, error } = await getSupabase().from("certificates").select("*").order("created_at", { ascending: false });
	if (error) throw error;
	return data.map(fromRow);
}

// Removes the row, then the student photo unless another saved certificate still uses it
export async function deleteCertificate(cert: SavedCertificate, others: SavedCertificate[]): Promise<void> {
	const sb = getSupabase();
	const { error } = await sb.from("certificates").delete().eq("id", cert.id);
	if (error) throw error;
	const photo = cert.data.student.photo;
	if (photo && !others.some((c) => c.id !== cert.id && c.data.student.photo === photo)) {
		await sb.storage.from("photos").remove([photo.split("/").slice(1).join("/")]);
	}
}

export async function shareCertificate(id: string): Promise<{ shareToken: string; shareExpiresAt: string }> {
	const { data, error } = await getSupabase().rpc("share_certificate", { cert_id: id });
	if (error) throw error;
	return { shareToken: data, shareExpiresAt: new Date(Date.now() + 30 * 864e5).toISOString() };
}

export async function unshareCertificate(id: string): Promise<void> {
	const { error } = await getSupabase().rpc("unshare_certificate", { cert_id: id });
	if (error) throw error;
}

// Public share link → certificate, or null when the link is unknown or expired
export async function loadSharedCertificate(token: string): Promise<SavedCertificate | null> {
	const { data, error } = await getSupabase().rpc("get_shared_certificate", { token });
	if (error) throw error;
	return data[0] ? fromRow(data[0]) : null;
}

export interface Verification {
	student_name: string;
	admission_number: string;
	class_at_leaving: string;
	date_of_leaving: string;
	date_of_issue: string;
	school_name: string;
	issued_at: string;
	hash: string;
}

export async function verifyCertificate(id: string): Promise<Verification | null> {
	if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
	const { data, error } = await getSupabase().rpc("verify_certificate", { cert_id: id });
	if (error) throw error;
	return data[0] ?? null;
}

export const shareUrl = (token: string) => `${location.origin}/c/${token}`;
export const verifyUrl = (id: string) => `${location.origin}/v/${id}`;

// QR (bottom-centre of the front or back page) linking to the verification page, captioned "Scan to verify"
const QR = { size: 15, bottom: 5 }; // mm
async function qrImage(url: string): Promise<string> {
	const c = document.createElement("canvas");
	await QRCode.toCanvas(c, url, { margin: 0, width: 300, errorCorrectionLevel: "M" });
	const out = document.createElement("canvas");
	out.width = 300;
	out.height = 344;
	const ctx = out.getContext("2d")!;
	ctx.fillStyle = "white";
	ctx.fillRect(0, 0, out.width, out.height);
	ctx.drawImage(c, 0, 0);
	ctx.fillStyle = "black";
	ctx.font = "30px sans-serif";
	ctx.textAlign = "center";
	ctx.fillText("Scan to verify", 150, 334);
	return out.toDataURL("image/png");
}

// Snapshot → form data (images as data URLs) and the frozen layout, QR included when the school wants it
export async function openCertificate(cert: SavedCertificate): Promise<{ data: TCData; layout: TCLayout | null }> {
	const s = cert.data;
	const [logo, photo] = await Promise.all([loadImage(s.school.schoolLogoUrl), loadImage(s.student.photo)]);
	const data: TCData = { school: { ...s.school, schoolLogoUrl: logo }, student: { ...s.student, photo }, meta: s.meta };
	const template = templateAt(s.template);
	if (!template) return { data, layout: null };
	const layout = template.build(data);
	const position = s.school.qrPosition ?? (s.school.showQr === false ? "off" : "front");
	if (position !== "off") {
		const h = (QR.size * 344) / 300;
		const back = position === "back" && layout.backPage; // no back page: falls back to the front
		const x = (PAGE.width - QR.size) / 2;
		layout.images = [...layout.images, { src: await qrImage(verifyUrl(cert.id)), x, y: PAGE.height - QR.bottom - h, w: QR.size, h, back }];
	}
	return { data, layout };
}
