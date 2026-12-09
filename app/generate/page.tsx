// /app/generate/page.tsx

"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { InputGroup } from "@/components/ui/input-group";
import { SelectGroup } from "@/components/ui/select-group";
import { SelectWithOther } from "@/components/ui/select-with-other";
import { ImageUpload } from "@/components/ui/image-upload";
import { SuggestFormat } from "@/components/suggest-format";
import { TemplatePicker } from "@/components/template-picker";
import { AccountSettings } from "@/components/account-settings";
import { AppShell } from "@/components/app-shell";
import { CertificateViewer } from "@/components/certificate-viewer";
import { SavedCertificates } from "@/components/saved-certificates";
import { getDefaults } from "@/lib/defaults";
import {
	loadSchools,
	saveSchool,
	loadLocalSchools,
	saveLocalSchools,
	errorMessage,
	SavedSchools,
} from "@/lib/storage";
import { getSupabase } from "@/lib/supabase";
import {
	DEFAULT_TEMPLATE,
	TCLayout,
	templateAt,
	templateOf,
} from "@/lib/templates";
import { FIELDS, FieldKey } from "@/lib/fields";
import {
	FREE_SAVED,
	SavedCertificate,
	deleteCertificate,
	loadCertificates,
	loadSaveLimit,
	openCertificate,
	saveCertificate,
	shareCertificate,
	unshareCertificate,
} from "@/lib/certificates";
import {
	TCData,
	SchoolInfo,
	StudentInfo,
	CertificateMeta,
	BOARDS,
	MEDIUMS,
	RECOGNITION_STATUSES,
} from "@/lib/types";

type Section = "school" | "student" | "template" | "saved" | "settings";

const SECTIONS: { id: Section; label: string; group: string }[] = [
	{ id: "school", label: "School Profile", group: "Generate" },
	{ id: "student", label: "Student", group: "Generate" },
	{ id: "template", label: "Template", group: "Generate" },
	{ id: "saved", label: "Saved Certificates", group: "Records" },
	{ id: "settings", label: "Settings", group: "Account" },
];

const GenerateTCPage = () => {
	const router = useRouter();
	const [tcData, setTcData] = useState<TCData>(getDefaults());
	const [savedSchools, setSavedSchools] = useState<SavedSchools>([]);
	const [section, setSection] = useState<Section>("student");
	const [mobileView, setMobileView] = useState<"form" | "preview">("form"); // phones show one at a time
	const [saving, setSaving] = useState(false);
	const [localCount, setLocalCount] = useState(0); // schools left in this browser to import
	const [templateId, setTemplateId] = useState<string>(DEFAULT_TEMPLATE);
	const [showSuggest, setShowSuggest] = useState(false);
	const [certs, setCerts] = useState<SavedCertificate[]>([]);
	const [saveLimit, setSaveLimit] = useState(FREE_SAVED);
	const [opened, setOpened] = useState<{
		cert: SavedCertificate;
		data: TCData;
		layout: TCLayout | null;
	} | null>(null);
	const template = templateOf(templateId);
	const layout = template.build(tcData);

	// Switching school also switches to its default template
	const selectSchool = (school: SchoolInfo) => {
		setTcData((prev) => ({ ...prev, school }));
		setTemplateId(school.templateId || DEFAULT_TEMPLATE);
	};

	useEffect(() => {
		const initializeDashboard = async () => {
			const {
				data: { session },
			} = await getSupabase().auth.getSession();
			if (!session) return router.replace("/login");

			loadCertificates()
				.then(setCerts)
				.catch((e) => console.error("Loading saved certificates failed:", e));
			loadSaveLimit()
				.then(setSaveLimit)
				.catch((e) => console.error("Loading the save limit failed:", e));
			const schools = await loadSchools();
			const local = loadLocalSchools().length;
			setSavedSchools(schools);
			setLocalCount(local);

			if (schools.length > 0) {
				selectSchool(schools[0]);
			} else if (local === 0) {
				setSection("school");
			}
		};
		initializeDashboard().catch((e) => {
			console.error("Loading schools failed:", e);
			alert(`Could not load your schools: ${errorMessage(e)}`);
		});
	}, [router]);

	const updateSchool = (
		field: keyof TCData["school"],
		value: string | number | boolean,
	) => {
		setTcData((prev) => ({
			...prev,
			school: {
				...prev.school,
				[field]: value,
			},
		}));
	};

	const updateStudent = (
		field: keyof TCData["student"],
		value: string | number | boolean | null,
	) => {
		setTcData((prev) => ({
			...prev,
			student: {
				...prev.student,
				[field]: value,
			},
		}));
	};

	const updateCertificateMeta = (
		field: keyof TCData["meta"],
		value: string | number | boolean | null,
	) => {
		setTcData((prev) => ({
			...prev,
			meta: {
				...prev.meta,
				[field]: value,
			},
		}));
	};

	const handleAddNewSchool = () => {
		setTcData((prev) => ({ ...prev, school: getDefaults().school }));
		setSection("school");
	};

	const handleSaveSchool = async (school: SchoolInfo, close: boolean) => {
		if (!school.schoolName.trim()) return alert("School name is required.");
		setSaving(true);
		try {
			const saved = await saveSchool(school);
			selectSchool(saved);
			setSavedSchools((prev) =>
				prev.some((s) => s.schoolID === saved.schoolID)
					? prev.map((s) => (s.schoolID === saved.schoolID ? saved : s))
					: [...prev, saved],
			);
			if (close) setSection("student");
		} catch (e) {
			console.error("Saving school failed:", e);
			alert(`Could not save the school: ${errorMessage(e)}`);
		} finally {
			setSaving(false);
		}
	};

	// One-time move of schools saved in this browser (pre-Supabase) to the account
	const handleImportLocal = async () => {
		setSaving(true);
		try {
			// Each imported school is dropped from the browser right away, so a retry never duplicates it
			const remaining = loadLocalSchools();
			while (remaining.length) {
				const s = remaining[0];
				const logo = s.schoolLogoUrl?.startsWith("data:")
					? s.schoolLogoUrl
					: "";
				await saveSchool({ ...s, schoolID: "", schoolLogoUrl: logo });
				remaining.shift();
				saveLocalSchools(remaining);
				setLocalCount(remaining.length);
			}
			const schools = await loadSchools();
			setSavedSchools(schools);
			if (schools[0]) selectSchool(schools[0]);
		} catch (e) {
			console.error("Import failed:", e);
			alert(`Import failed: ${errorMessage(e)}`);
		} finally {
			setSaving(false);
		}
	};

	// One form input, driven by the field definitions the selected template asks for
	const renderField = (key: FieldKey) => {
		const f = FIELDS[key];
		if (!f) return null;
		const value = f.meta
			? tcData.meta[key as keyof CertificateMeta]
			: tcData.student[key as keyof StudentInfo];
		const set = (val: string | number | boolean | null) =>
			f.meta
				? updateCertificateMeta(key as keyof CertificateMeta, val)
				: updateStudent(key as keyof StudentInfo, val);
		const text = value === null || value === undefined ? "" : String(value);

		if (f.other)
			return (
				<SelectWithOther
					key={key}
					label={f.label}
					value={text}
					onChange={set}
					options={f.options ?? []}
					otherValue={String(tcData.student[f.other] ?? "")}
					onOtherChange={(e) => updateStudent(f.other!, e)}
					required={f.required}
				/>
			);
		return (
			<div key={key} className={f.wide ? "md:col-span-2" : undefined}>
				{f.type === "photo" ? (
					<ImageUpload
						label={f.label}
						value={text}
						onChange={set}
						aspect={24 / 28}
					/>
				) : f.type === "yesno" ? (
					<SelectGroup
						label={f.label}
						value={value ? "Yes" : "No"}
						onChange={(e) => set(e === "Yes")}
						options={["Yes", "No"]}
						required={f.required}
					/>
				) : f.options ? (
					<SelectGroup
						label={f.label}
						value={text}
						onChange={set}
						options={f.options}
						required={f.required}
					/>
				) : (
					<InputGroup
						label={f.label}
						type={f.type}
						value={text}
						onChange={(e) =>
							set(f.type === "number" ? (e === "" ? null : Number(e)) : e)
						}
						placeholder={f.placeholder}
						required={f.required}
					/>
				)}
			</div>
		);
	};

	const openSaved = async (cert: SavedCertificate) => {
		try {
			setOpened({ cert, ...(await openCertificate(cert)) });
		} catch (e) {
			console.error("Opening certificate failed:", e);
			alert(`Could not open the certificate: ${errorMessage(e)}`);
		}
	};

	// Keeps the list and the open certificate in sync after a share change
	const patchCert = (id: string, patch: Partial<SavedCertificate>) => {
		setCerts((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
		setOpened((o) =>
			o && o.cert.id === id ? { ...o, cert: { ...o.cert, ...patch } } : o,
		);
	};

	// Runs a saved-certificate action with the busy flag and an error alert
	const certAction = async (label: string, action: () => Promise<void>) => {
		setSaving(true);
		try {
			await action();
		} catch (e) {
			console.error(`${label} failed:`, e);
			alert(`${label} failed: ${errorMessage(e)}`);
		} finally {
			setSaving(false);
		}
	};

	const handleSaveCertificate = () => {
		if (!tcData.student.studentName.trim())
			return alert("Enter the student's name before saving.");
		return certAction("Saving the certificate", async () => {
			const cert = await saveCertificate(tcData, templateId);
			setCerts((prev) => [cert, ...prev]);
			await openSaved(cert);
			setSection("saved");
		});
	};

	const handleDeleteCertificate = (cert: SavedCertificate) => {
		const name = cert.data.student.studentName || "this student";
		if (
			!confirm(
				`Delete the saved certificate for ${name}? Its share link stops working.`,
			)
		)
			return;
		return certAction("Deleting the certificate", async () => {
			await deleteCertificate(cert, certs);
			setCerts((prev) => prev.filter((c) => c.id !== cert.id));
			setOpened((o) => (o?.cert.id === cert.id ? null : o));
		});
	};

	// Corrections: the saved student details go back into the form under the same school and template
	const handleCopyToForm = async (cert: SavedCertificate) => {
		const { data } =
			opened?.cert.id === cert.id ? opened : await openCertificate(cert);
		const school = savedSchools.find(
			(s) => s.schoolID === cert.data.school.schoolID,
		);
		if (school) selectSchool(school);
		setTcData((prev) => ({ ...prev, student: data.student, meta: data.meta }));
		setTemplateId(cert.data.template.split("@")[0]);
		setSection("student");
		setMobileView("form");
	};

	return (
		<AppShell
			nav={SECTIONS.map((x) => ({
				...x,
				disabled:
					savedSchools.length === 0 &&
					(x.id === "student" || x.id === "template"),
			}))}
			active={section}
			onNavigate={(id) => {
				setSection(id as Section);
				if (id === "saved" && !opened && certs[0]) openSaved(certs[0]);
			}}
			sidebarTop={
				<div className="flex gap-2 lg:block lg:space-y-2">
					<select
						aria-label="Active school"
						className="flex-1 min-w-0 lg:w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm h-10 bg-white"
						value={tcData.school.schoolID || ""}
						onChange={(e) => {
							const selected = savedSchools.find(
								(s) => s.schoolID === e.target.value,
							);
							if (selected) selectSchool(selected);
						}}
					>
						<option value="" disabled>
							Select School...
						</option>
						{savedSchools.map((school) => (
							<option key={school.schoolID} value={school.schoolID}>
								{school.schoolName}
							</option>
						))}
					</select>
					<button
						onClick={handleAddNewSchool}
						className="shrink-0 lg:w-full text-sm bg-blue-50 hover:bg-blue-100 text-blue-700 px-3 py-1.5 rounded-md font-semibold transition-colors"
					>
						+ New School
					</button>
				</div>
			}
		>
			{section === "settings" ? (
				<div className="p-6 lg:p-10 max-w-5xl">
					<h1 className="text-2xl font-bold mb-8">Settings</h1>
					<AccountSettings onSignedOut={() => router.replace("/login")} />
				</div>
			) : (
				<div className="flex flex-col lg:flex-row lg:h-full">
					{/* Left: the active Generate tab */}
					<section
						className={`${mobileView === "preview" ? "max-lg:hidden" : ""} w-full lg:w-1/2 2xl:w-5/12 h-auto lg:h-full bg-slate-50 lg:overflow-y-auto lg:border-r p-4 sm:p-6 lg:p-8 text-slate-800`}
					>
						{localCount > 0 && (
							<div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
								<p>
									Import {localCount} school{localCount > 1 ? "s" : ""} saved in
									this browser to your account?
								</p>
								<div className="flex gap-2 shrink-0">
									<button
										onClick={() => {
											setLocalCount(0);
											if (savedSchools.length === 0) setSection("school");
										}}
										className="text-slate-500 hover:text-slate-700 font-semibold px-3 py-1.5"
									>
										Not now
									</button>
									<button
										onClick={handleImportLocal}
										disabled={saving}
										className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-3 py-1.5 rounded-md transition-colors disabled:opacity-50"
									>
										{saving ? "Importing…" : "Import"}
									</button>
								</div>
							</div>
						)}
						<div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
							<h1 className="text-2xl font-bold mb-6">
								{SECTIONS.find((x) => x.id === section)?.label}
							</h1>
							{section === "school" && (
								<>
									{savedSchools.length === 0 && (
										<p className="text-sm text-slate-500 -mt-4 mb-6">
											Save your first school to start generating certificates.
										</p>
									)}
									<div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-slate-800">
										<InputGroup
											label="School Name"
											value={tcData.school.schoolName}
											onChange={(e) => updateSchool("schoolName", e)}
											required={true}
										/>
										<InputGroup
											label="Address"
											value={tcData.school.schoolAddress}
											onChange={(e) => updateSchool("schoolAddress", e)}
											required={true}
										/>
										<SelectWithOther
											label="Board"
											value={tcData.school.boardAffiliation || ""}
											onChange={(e) => updateSchool("boardAffiliation", e)}
											options={BOARDS}
											otherValue={tcData.school.boardNameCustom || ""}
											onOtherChange={(e) => updateSchool("boardNameCustom", e)}
											required={true}
										/>
										<InputGroup
											label="Affiliation Number"
											value={tcData.school.affiliationNumber || ""}
											onChange={(e) => updateSchool("affiliationNumber", e)}
											required={false}
										/>
										<InputGroup
											label="School Code"
											value={tcData.school.schoolCode || ""}
											onChange={(e) => updateSchool("schoolCode", e)}
											required={false}
										/>
										<InputGroup
											label="Contact Number"
											value={tcData.school.schoolPhone || ""}
											onChange={(e) => updateSchool("schoolPhone", e)}
											required={false}
										/>
										<InputGroup
											label="Email"
											value={tcData.school.schoolEmail || ""}
											onChange={(e) => updateSchool("schoolEmail", e)}
											required={false}
										/>
										<InputGroup
											label="Website"
											value={tcData.school.website || ""}
											onChange={(e) => updateSchool("website", e)}
											required={false}
										/>
										<InputGroup
											label="Society / Trust"
											value={tcData.school.society || ""}
											onChange={(e) => updateSchool("society", e)}
											placeholder="Managing society, trust or council"
											required={false}
										/>
										<ImageUpload
											label="School Logo"
											value={tcData.school.schoolLogoUrl || ""}
											onChange={(e) => updateSchool("schoolLogoUrl", e)}
										/>
										<SelectWithOther
											label="Medium"
											value={tcData.school.schoolMedium || ""}
											onChange={(e) => updateSchool("schoolMedium", e)}
											options={MEDIUMS}
											otherValue={tcData.school.schoolMediumCustom || ""}
											onOtherChange={(e) =>
												updateSchool("schoolMediumCustom", e)
											}
											required={false}
										/>
										<SelectWithOther
											label="Recognition Status"
											value={tcData.school.recognitionStatus || ""}
											onChange={(e) => updateSchool("recognitionStatus", e)}
											options={RECOGNITION_STATUSES}
											otherValue={tcData.school.recognitionStatusCustom || ""}
											onOtherChange={(e) =>
												updateSchool("recognitionStatusCustom", e)
											}
											required={false}
										/>
										<InputGroup
											label="Heading Subtitle"
											value={tcData.school.schoolSubtitle || ""}
											onChange={(e) => updateSchool("schoolSubtitle", e)}
											required={false}
										/>
										<InputGroup
											label="Certificate Title"
											value={tcData.school.certificateTitle || ""}
											onChange={(e) =>
												updateSchool("certificateTitle", e.toUpperCase())
											}
											placeholder="SCHOOL LEAVING CERTIFICATE"
											required={false}
										/>
										<SelectGroup
											label="Header Logo"
											value={
												(tcData.school.showHeaderLogo ?? true) ? "Yes" : "No"
											}
											onChange={(e) =>
												updateSchool("showHeaderLogo", e === "Yes")
											}
											options={["Yes", "No"]}
											required={false}
										/>
										<SelectGroup
											label="Logo Watermark"
											value={tcData.school.showWatermark ? "Yes" : "No"}
											onChange={(e) =>
												updateSchool("showWatermark", e === "Yes")
											}
											options={["Yes", "No"]}
											required={false}
										/>
										<SelectGroup
											label="Back Page (watermark only)"
											value={tcData.school.showBackPage ? "Yes" : "No"}
											onChange={(e) =>
												updateSchool("showBackPage", e === "Yes")
											}
											options={["Yes", "No"]}
											required={false}
										/>
										<SelectGroup
											label="QR Code on Saved Certificates"
											value={{ front: "Front", back: "Back", off: "Off" }[tcData.school.qrPosition ?? "front"]}
											onChange={(e) => updateSchool("qrPosition", e.toLowerCase())}
											options={["Front", "Back", "Off"]}
											required={false}
										/>
									</div>
									<div className="mt-8 flex justify-end">
										<button
											onClick={() => handleSaveSchool(tcData.school, true)}
											disabled={saving}
											className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-6 rounded-md disabled:opacity-50"
										>
											{saving ? "Saving…" : "Save School Details"}
										</button>
									</div>
								</>
							)}
							{section === "student" && (
								<>
									<div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
										<InputGroup
											label="Session"
											value={tcData.student.session || ""}
											onChange={(e) => updateStudent("session", e)}
											required={true}
										/>
									</div>
									<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
										{template.fields.map(renderField)}
									</div>
									<div className="mt-8 flex justify-end">
										<button
											onClick={() =>
												setTcData((prev) => ({
													...prev,
													student: getDefaults().student,
													meta: getDefaults().meta,
												}))
											}
											className="text-sm font-bold text-slate-500 hover:text-red-600 px-4 py-2 rounded-md whitespace-nowrap transition-colors"
										>
											Clear Data
										</button>
									</div>
								</>
							)}
							{section === "saved" && (
								<SavedCertificates
									certs={certs}
									limit={saveLimit}
									openedId={opened?.cert.id}
									busy={saving}
									onOpen={openSaved}
									onCopy={handleCopyToForm}
									onDelete={handleDeleteCertificate}
									onShare={(c) =>
										certAction("Creating the share link", async () =>
											patchCert(c.id, await shareCertificate(c.id)),
										)
									}
									onUnshare={(c) =>
										certAction("Stopping sharing", async () => {
											await unshareCertificate(c.id);
											patchCert(c.id, {
												shareToken: null,
												shareExpiresAt: null,
											});
										})
									}
								/>
							)}
							{section === "template" && (
								<div className="space-y-4">
									<TemplatePicker
										label="Template for this certificate"
										value={templateId}
										data={tcData}
										onChange={setTemplateId}
										onSuggest={() => setShowSuggest(true)}
									/>
									{tcData.school.schoolID &&
										(templateId ===
										(tcData.school.templateId || DEFAULT_TEMPLATE) ? (
											<p className="text-sm text-slate-500">
												This is the default template for{" "}
												{tcData.school.schoolName}.
											</p>
										) : (
											<button
												onClick={() =>
													handleSaveSchool(
														{ ...tcData.school, templateId },
														false,
													)
												}
												disabled={saving}
												className="text-sm bg-blue-50 hover:bg-blue-100 text-blue-700 px-3 py-1.5 rounded-md font-semibold transition-colors disabled:opacity-50"
											>
												{saving
													? "Saving…"
													: `Set as default for ${tcData.school.schoolName}`}
											</button>
										))}
								</div>
							)}
						</div>
					</section>
					{/* Right: live preview and download, shared by the Generate tabs */}
					<section
						className={`${mobileView === "form" ? "max-lg:hidden" : ""} w-full lg:w-1/2 2xl:w-7/12 h-auto lg:h-full bg-slate-200 lg:overflow-y-auto text-slate-800 flex flex-col`}
					>
						{section !== "saved" ? (
							<CertificateViewer
								layout={layout}
								fileName={tcData.student.studentName}
								title={
									<>
										<span className="text-slate-500">Template: </span>
										<span className="font-semibold">{template.name}</span>
									</>
								}
								actions={
									<button
										onClick={handleSaveCertificate}
										disabled={saving || certs.length >= saveLimit}
										title={
											certs.length >= saveLimit
												? "All slots are used. Delete a saved certificate first."
												: "Save a read-only copy you can share"
										}
										className="text-sm font-semibold px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 whitespace-nowrap transition-colors disabled:opacity-50"
									>
										{saving ? "Saving…" : `Save (${certs.length}/${saveLimit})`}
									</button>
								}
							/>
						) : opened?.layout ? (
							<CertificateViewer
								key={opened.cert.id}
								layout={opened.layout}
								fileName={opened.data.student.studentName}
								title={
									<>
										<span className="font-semibold">
											{opened.data.student.studentName}
										</span>
										<span className="text-slate-500">
											{" "}
											· {templateAt(opened.cert.data.template)?.name}
										</span>
									</>
								}
							/>
						) : (
							<p className="m-8 text-sm text-slate-500">
								{opened
									? "This certificate's template version is no longer available."
									: "Open a saved certificate to preview it."}
							</p>
						)}
					</section>
					{/* Phones: switch between form and preview */}
					<div className="lg:hidden sticky bottom-0 z-20 bg-white border-t border-slate-200 p-3 flex items-center justify-center">
						<div className="flex rounded-lg border border-slate-300 overflow-hidden text-sm font-semibold">
							{(["form", "preview"] as const).map((v) => (
								<button
									key={v}
									onClick={() => setMobileView(v)}
									className={`px-4 py-2 capitalize transition-colors ${mobileView === v ? "bg-slate-800 text-white" : "bg-white text-slate-600"}`}
								>
									{v === "form" && section === "saved" ? "List" : v}
								</button>
							))}
						</div>
					</div>
				</div>
			)}

			{showSuggest && (
				<SuggestFormat
					schoolId={tcData.school.schoolID}
					onClose={() => setShowSuggest(false)}
				/>
			)}
		</AppShell>
	);
};

export default GenerateTCPage;
