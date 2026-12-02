// /app/generate/page.tsx

"use client";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { InputGroup } from "@/components/ui/input-group";
import { SelectGroup } from "@/components/ui/select-group";
import { SelectWithOther } from "@/components/ui/select-with-other";
import { ImageUpload } from "@/components/ui/image-upload";
import { SuggestFormat } from "@/components/suggest-format";
import { TemplatePicker } from "@/components/template-picker";
import { AccountSettings } from "@/components/account-settings";
import { TabbedDialog } from "@/components/ui/tabbed-dialog";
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
import { DEFAULT_TEMPLATE, templateOf } from "@/lib/templates";
import { FIELDS, FieldKey } from "@/lib/fields";
import { downloadTC, FORMATS, Format } from "@/lib/export";
import { TCPage } from "@/components/tc-page";
import {
	TCData,
	SchoolInfo,
	StudentInfo,
	CertificateMeta,
	BOARDS,
	MEDIUMS,
	RECOGNITION_STATUSES,
} from "@/lib/types";

type SettingsTab = "school" | "template" | "account";

const GenerateTCPage = () => {
	const router = useRouter();
	const [tcData, setTcData] = useState<TCData>(getDefaults());
	const [savedSchools, setSavedSchools] = useState<SavedSchools>([]);
	const [settingsTab, setSettingsTab] = useState<SettingsTab | null>(null); // open settings dialog
	const [format, setFormat] = useState<Format>("PDF");
	const [downloading, setDownloading] = useState(false);
	const [saving, setSaving] = useState(false);
	const [localCount, setLocalCount] = useState(0); // schools left in this browser to import
	const [templateId, setTemplateId] = useState<string>(DEFAULT_TEMPLATE);
	const [showSuggest, setShowSuggest] = useState(false);
	const frontRef = useRef<HTMLDivElement>(null);
	const backRef = useRef<HTMLDivElement>(null);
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

			const schools = await loadSchools();
			const local = loadLocalSchools().length;
			setSavedSchools(schools);
			setLocalCount(local);

			if (schools.length > 0) {
				selectSchool(schools[0]);
			} else if (local === 0) {
				setSettingsTab("school");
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
		setSettingsTab("school");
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
			if (close) setSettingsTab(null);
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
				const logo = s.schoolLogoUrl?.startsWith("data:") ? s.schoolLogoUrl : "";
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
		const value = f.meta ? tcData.meta[key as keyof CertificateMeta] : tcData.student[key as keyof StudentInfo];
		const set = (val: string | number | boolean | null) =>
			f.meta ? updateCertificateMeta(key as keyof CertificateMeta, val) : updateStudent(key as keyof StudentInfo, val);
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
					<ImageUpload label={f.label} value={text} onChange={set} aspect={24 / 28} />
				) : f.type === "yesno" ? (
					<SelectGroup label={f.label} value={value ? "Yes" : "No"} onChange={(e) => set(e === "Yes")} options={["Yes", "No"]} required={f.required} />
				) : f.options ? (
					<SelectGroup label={f.label} value={text} onChange={set} options={f.options} required={f.required} />
				) : (
					<InputGroup
						label={f.label}
						type={f.type}
						value={text}
						onChange={(e) => set(f.type === "number" ? (e === "" ? null : Number(e)) : e)}
						placeholder={f.placeholder}
						required={f.required}
					/>
				)}
			</div>
		);
	};

	const handleDownload = async () => {
		setDownloading(true);
		try {
			await downloadTC(
				format,
				[layout],
				[frontRef.current, backRef.current].filter((n) => n !== null),
				tcData.student.studentName || "TC",
			);
		} catch (e) {
			console.error("Download failed:", e);
			alert("Download failed. If the logo is a web link, try an uploaded image instead.");
		} finally {
			setDownloading(false);
		}
	};

	return (
		<div className="min-h-screen flex flex-col lg:flex-row bg-slate-100 relative">
			{/* Left Section */}
			<section className="w-full lg:w-5/12 xl:w-2/5 h-auto lg:h-screen bg-slate-50 lg:overflow-y-auto lg:border-r px-4 pt-4 pb-4 sm:px-6 sm:pt-6 lg:px-8 lg:pt-8 lg:pb-4 text-slate-800">
				<div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 mb-6">
					<div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
						<h1 className="text-2xl font-bold text-slate-800">
							Generate TC
						</h1>
						<div className="flex gap-3">
							<button
								onClick={handleAddNewSchool}
								className="text-sm bg-blue-50 hover:bg-blue-100 text-blue-700 px-3 py-1.5 rounded-md font-semibold transition-colors"
							>
								+ New School
							</button>
							<button
								onClick={() => setSettingsTab("school")}
								className="text-sm bg-slate-200 hover:bg-slate-300 text-slate-700 px-3 py-1.5 rounded-md font-semibold transition-colors"
							>
								Settings
							</button>
						</div>
					</div>
					<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
						<div className="flex flex-col">
							<label className="block text-sm font-medium text-slate-700 mb-1">
								Select Active School
							</label>
							<select
								className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-800 h-10"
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
									<option
										key={school.schoolID}
										value={school.schoolID}
									>
										{school.schoolName}
									</option>
								))}
							</select>
						</div>
						<InputGroup
							label="Session"
							value={tcData.student.session || ""}
							onChange={(e) => updateStudent("session", e)}
							required={true}
						/>
						<div className="md:col-span-2 flex items-center justify-between gap-3 rounded-md border border-slate-200 px-3 py-2">
							<p className="text-sm">
								<span className="text-slate-500">Template: </span>
								<span className="font-semibold">{template.name}</span>
							</p>
							<button
								onClick={() => setSettingsTab("template")}
								className="text-sm bg-slate-200 hover:bg-slate-300 text-slate-700 px-3 py-1.5 rounded-md font-semibold transition-colors"
							>
								Change
							</button>
						</div>
					</div>
				</div>
				{localCount > 0 && (
					<div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
						<p>
							Import {localCount} school{localCount > 1 ? "s" : ""} saved in this browser
							to your account?
						</p>
						<div className="flex gap-2 shrink-0">
							<button
								onClick={() => {
									setLocalCount(0);
									if (savedSchools.length === 0) setSettingsTab("school");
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
				<div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 mb-10">
					<div className="mb-6 flex items-center gap-2">
						<div className="w-1.5 h-6 bg-blue-600 rounded-full"></div>
						<h2 className="text-xl font-bold text-slate-800">
							Student Details
						</h2>
					</div>
					<hr className="border-slate-300 mb-4" />
					<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
						{template.fields.map(renderField)}
					</div>
				</div>
				<div className="bg-white rounded-xl shadow-lg border border-slate-200 p-4 sticky bottom-4 z-10 flex justify-between items-center mt-2">
					<button
						onClick={() =>
							setTcData((prev) => ({
								...prev,
								student: getDefaults().student,
								meta: getDefaults().meta,
							}))
						}
						className="text-sm font-bold text-slate-500 hover:text-red-600 px-4 py-2 rounded-md transition-colors"
					>
						Clear Data
					</button>
					<div className="flex items-center gap-3">
						<div className="flex rounded-lg border border-slate-300 overflow-hidden text-sm font-semibold">
							{FORMATS.map((f) => (
								<button
									key={f}
									onClick={() => setFormat(f)}
									className={`px-3 py-2 transition-colors ${format === f ? "bg-slate-800 text-white" : "bg-white text-slate-600 hover:bg-slate-100"}`}
								>
									{f}
								</button>
							))}
						</div>
						<button
							onClick={handleDownload}
							disabled={downloading}
							className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 px-6 rounded-lg shadow-sm transition-colors disabled:opacity-50"
						>
							{downloading ? "Preparing…" : "Download ↓"}
						</button>
					</div>
				</div>
			</section>
			{/* Right Section */}
			<section className="w-full lg:w-7/12 xl:w-3/5 h-auto lg:h-screen bg-slate-200 lg:overflow-y-auto p-4 sm:p-8 text-slate-800 flex flex-col items-center">
				<div className="flex flex-col gap-8 [zoom:0.45] sm:[zoom:0.7] lg:[zoom:0.6] xl:[zoom:0.75] 2xl:[zoom:0.9]">
					<div className="shadow-2xl">
						<TCPage ref={frontRef} layout={layout} />
					</div>
					{layout.backPage && (
						<div className="shadow-2xl">
							<TCPage ref={backRef} layout={layout} side="back" />
						</div>
					)}
				</div>
			</section>

			{settingsTab && (
				<TabbedDialog
					title="Settings"
					active={settingsTab}
					onTab={(id) => setSettingsTab(id as SettingsTab)}
					// The first school must be saved before the dialog can close
					onClose={savedSchools.length > 0 ? () => setSettingsTab(null) : undefined}
					tabs={[
						{
							id: "school",
							label: "School Profile",
							content: (
								<>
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
										onChange={(e) =>
											updateSchool("schoolAddress", e)
										}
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
										onChange={(e) =>
											updateSchool("affiliationNumber", e)
										}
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
										onOtherChange={(e) => updateSchool("schoolMediumCustom", e)}
										required={false}
									/>
									<SelectWithOther
										label="Recognition Status"
										value={tcData.school.recognitionStatus || ""}
										onChange={(e) => updateSchool("recognitionStatus", e)}
										options={RECOGNITION_STATUSES}
										otherValue={tcData.school.recognitionStatusCustom || ""}
										onOtherChange={(e) => updateSchool("recognitionStatusCustom", e)}
										required={false}
									/>
									<InputGroup
										label="Heading Subtitle"
										value={tcData.school.schoolSubtitle || ""}
										onChange={(e) =>
											updateSchool("schoolSubtitle", e)
										}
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
										value={tcData.school.showHeaderLogo ?? true ? "Yes" : "No"}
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
							),
						},
						{
							id: "template",
							label: "Template",
							content: (
								<div className="space-y-4">
									<TemplatePicker
										label="Template for this certificate"
										value={templateId}
										data={tcData}
										onChange={setTemplateId}
										onSuggest={() => setShowSuggest(true)}
									/>
									{tcData.school.schoolID &&
										(templateId === (tcData.school.templateId || DEFAULT_TEMPLATE) ? (
											<p className="text-sm text-slate-500">
												This is the default template for {tcData.school.schoolName}.
											</p>
										) : (
											<button
												onClick={() => handleSaveSchool({ ...tcData.school, templateId }, false)}
												disabled={saving}
												className="text-sm bg-blue-50 hover:bg-blue-100 text-blue-700 px-3 py-1.5 rounded-md font-semibold transition-colors disabled:opacity-50"
											>
												{saving ? "Saving…" : `Set as default for ${tcData.school.schoolName}`}
											</button>
										))}
								</div>
							),
						},
						{
							id: "account",
							label: "Account",
							content: <AccountSettings onSignedOut={() => router.replace("/login")} />,
						},
					]}
				/>
			)}

			{showSuggest && (
				<SuggestFormat schoolId={tcData.school.schoolID} onClose={() => setShowSuggest(false)} />
			)}
		</div>
	);
};

export default GenerateTCPage;
