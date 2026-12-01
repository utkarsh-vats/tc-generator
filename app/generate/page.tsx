// /app/generate/page.tsx

"use client";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { InputGroup } from "@/components/ui/input-group";
import { SelectGroup } from "@/components/ui/select-group";
import { SelectWithOther } from "@/components/ui/select-with-other";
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
import { TEMPLATES } from "@/lib/templates";
import { downloadTC, squarePng, FORMATS, Format } from "@/lib/export";
import { TCPage } from "@/components/tc-page";
import {
	TCData,
	BOARDS,
	CASTE_CATEGORIES,
	GENDERS,
	RESULTS,
	PRINTED_PARENT,
	MEDIUMS,
	RECOGNITION_STATUSES,
} from "@/lib/types";

const GenerateTCPage = () => {
	const router = useRouter();
	const [tcData, setTcData] = useState<TCData>(getDefaults());
	const [savedSchools, setSavedSchools] = useState<SavedSchools>([]);
	const [showSchoolModal, setShowSchoolModal] = useState(false);
	const [format, setFormat] = useState<Format>("PDF");
	const [downloading, setDownloading] = useState(false);
	const [saving, setSaving] = useState(false);
	const [localCount, setLocalCount] = useState(0); // schools left in this browser to import
	const frontRef = useRef<HTMLDivElement>(null);
	const backRef = useRef<HTMLDivElement>(null);
	const layout = TEMPLATES.slc.build(tcData);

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
				setTcData((prev) => ({ ...prev, school: schools[0] }));
			} else if (local === 0) {
				setShowSchoolModal(true);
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
		setShowSchoolModal(true);
	};

	const handleSaveSchoolModal = async () => {
		if (!tcData.school.schoolName.trim()) return alert("School name is required.");
		setSaving(true);
		try {
			const saved = await saveSchool(tcData.school);
			setTcData((prev) => ({ ...prev, school: saved }));
			setSavedSchools((prev) =>
				prev.some((s) => s.schoolID === saved.schoolID)
					? prev.map((s) => (s.schoolID === saved.schoolID ? saved : s))
					: [...prev, saved],
			);
			setShowSchoolModal(false);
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
			if (schools[0]) setTcData((prev) => ({ ...prev, school: schools[0] }));
		} catch (e) {
			console.error("Import failed:", e);
			alert(`Import failed: ${errorMessage(e)}`);
		} finally {
			setSaving(false);
		}
	};

	const handleSignOut = async () => {
		await getSupabase().auth.signOut();
		router.replace("/login");
	};

	const handleLogoUpload = async (file?: File) => {
		if (!file) return;
		const url = URL.createObjectURL(file);
		try {
			updateSchool("schoolLogoUrl", await squarePng(url));
		} catch {
			alert("Could not read that image. Try a PNG or JPG file.");
		} finally {
			URL.revokeObjectURL(url);
		}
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
								onClick={() => setShowSchoolModal(true)}
								className="text-sm bg-slate-200 hover:bg-slate-300 text-slate-700 px-3 py-1.5 rounded-md font-semibold transition-colors disabled:opacity-50"
								disabled={!tcData.school.schoolID} // Prevent editing if no school is selected
							>
								Edit Active
							</button>
							<button
								onClick={handleSignOut}
								className="text-sm text-slate-500 hover:text-red-600 px-3 py-1.5 rounded-md font-semibold transition-colors"
							>
								Sign out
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
									if (selected)
										setTcData((prev) => ({
											...prev,
											school: selected,
										}));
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
									if (savedSchools.length === 0) setShowSchoolModal(true);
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
						{/* <div className="md:col-span-2"></div> */}
						<InputGroup
							label="Student Name"
							value={tcData.student.studentName}
							onChange={(e) => updateStudent("studentName", e)}
							required={true}
						/>
						<InputGroup
							label="Father Name"
							value={tcData.student.fatherName}
							onChange={(e) => updateStudent("fatherName", e)}
							required={true}
						/>
						<InputGroup
							label="Mother Name"
							value={tcData.student.motherName}
							onChange={(e) => updateStudent("motherName", e)}
							required={true}
						/>
						<InputGroup
							label="Guardian Name"
							value={tcData.student.guardianName || ""}
							onChange={(e) => updateStudent("guardianName", e)}
							required={false}
						/>
						<InputGroup
							label="Date of Birth"
							value={tcData.student.dateOfBirth}
							onChange={(e) => updateStudent("dateOfBirth", e)}
							required={true}
							type="date"
						/>
						<SelectGroup
							label="Gender"
							value={tcData.student.gender || ""}
							onChange={(e) => updateStudent("gender", e)}
							required={true}
							options={GENDERS}
						/>
						<InputGroup
							label="Nationality"
							value={tcData.student.nationality}
							onChange={(e) => updateStudent("nationality", e)}
							required={true}
						/>
						<InputGroup
							label="Religion"
							value={tcData.student.religion}
							onChange={(e) => updateStudent("religion", e)}
							required={true}
						/>
						{/* Caste Category */}
						<SelectWithOther
							label="Caste Category"
							value={tcData.student.casteCategory}
							onChange={(e) => updateStudent("casteCategory", e)}
							options={CASTE_CATEGORIES}
							otherValue={tcData.student.otherCasteCategory || ""}
							onOtherChange={(e) => updateStudent("otherCasteCategory", e)}
							required={true}
						/>
						<div className="md:col-span-2">
							<InputGroup
								label="Address"
								value={tcData.student.residentialAddress || ""}
								onChange={(e) =>
									updateStudent("residentialAddress", e)
								}
								required={false}
							/>
						</div>
						<InputGroup
							label="Admission Number"
							value={tcData.meta.admissionNumber || ""}
							onChange={(e) =>
								updateCertificateMeta("admissionNumber", e)
							}
							required={true}
						/>
						<InputGroup
							label="PEN"
							value={tcData.student.pen || ""}
							onChange={(e) => updateStudent("pen", e)}
							required={false}
						/>
						<InputGroup
							label="Class of Admission"
							value={tcData.student.classOfFirstAdmission || ""}
							onChange={(e) =>
								updateStudent("classOfFirstAdmission", e)
							}
							required={false}
						/>
						<InputGroup
							label="Date of Admission"
							value={tcData.student.dateOfFirstAdmission}
							onChange={(e) =>
								updateStudent("dateOfFirstAdmission", e)
							}
							required={true}
							type="date"
						/>
						<InputGroup
							label="Date of Leaving"
							value={tcData.student.dateOfLeaving}
							onChange={(e) => updateStudent("dateOfLeaving", e)}
							required={true}
							type="date"
						/>
						<InputGroup
							label="Class of Leaving"
							value={tcData.student.classAtLeaving}
							onChange={(e) => updateStudent("classAtLeaving", e)}
							required={true}
						/>
						<InputGroup
							label="Date of Application"
							value={tcData.student.dateOfApplication || ""}
							onChange={(e) =>
								updateStudent("dateOfApplication", e)
							}
							required={false}
							type="date"
						/>
						<InputGroup
							label="Date of Issue"
							value={tcData.meta.dateOfIssue}
							onChange={(e) => {
								updateStudent("dateOfIssueOnCert", e);
								updateCertificateMeta("dateOfIssue", e);
							}}
							required={true}
							type="date"
						/>
						<SelectGroup
							label="Result"
							value={tcData.student.result || ""}
							onChange={(e) => updateStudent("result", e)}
							options={RESULTS}
							required={true}
						/>
						<SelectGroup
							label="All Dues Paid"
							value={tcData.student.allDuesPaid ? "Yes" : "No"}
							onChange={(e) =>
								updateStudent("allDuesPaid", e === "Yes")
							}
							options={["Yes", "No"]}
							required={true}
						/>
						<SelectGroup
							label="Promoted"
							value={
								tcData.student.qualifiedForPromotion
									? "Yes"
									: "No"
							}
							onChange={(e) =>
								updateStudent(
									"qualifiedForPromotion",
									e === "Yes",
								)
							}
							options={["Yes", "No"]}
							required={true}
						/>
						<SelectGroup
							label="Printed Parent"
							value={tcData.student.printedParent || ""}
							onChange={(e) => updateStudent("printedParent", e)}
							options={PRINTED_PARENT}
							required={true}
						/>
						<InputGroup
							label="Total Working Days"
							value={tcData.student.totalWorkingDays || ""}
							onChange={(e) =>
								updateStudent("totalWorkingDays", e)
							}
							required={true}
						/>
						<InputGroup
							label="Total Days Attended"
							value={tcData.student.totalDaysPresent || ""}
							onChange={(e) =>
								updateStudent("totalDaysPresent", e)
							}
							required={true}
						/>
						<InputGroup
							label="NCC Scout Guide"
							value={tcData.student.nccScoutGuide || ""}
							onChange={(e) => updateStudent("nccScoutGuide", e)}
							required={false}
						/>
						<InputGroup
							label="Extracurricular Activities"
							value={tcData.student.gamesAndExtracurricular || ""}
							onChange={(e) =>
								updateStudent("gamesAndExtracurricular", e)
							}
							required={false}
						/>
						<InputGroup
							label="General Conduct"
							value={tcData.student.generalConduct || ""}
							onChange={(e) => updateStudent("generalConduct", e)}
							required={true}
						/>
						<InputGroup
							label="Reason of Leaving"
							value={tcData.student.reasonForLeaving || ""}
							onChange={(e) =>
								updateStudent("reasonForLeaving", e)
							}
							required={false}
						/>
						<InputGroup
							label="Remarks"
							value={tcData.student.otherRemarks || ""}
							onChange={(e) => updateStudent("otherRemarks", e)}
							required={false}
						/>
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

			{showSchoolModal && (
				<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
					<div className="bg-white rounded-xl shadow-2xl p-8 max-w-3xl w-full max-h-[90vh] overflow-y-auto flex flex-col">
						<div className="flex justify-between items-center mb-6">
							<h2 className="text-xl font-bold text-slate-800">
								School Profile
							</h2>
							{savedSchools.length > 0 && (
								<button
									onClick={() => setShowSchoolModal(false)}
									className="text-slate-400 hover:text-slate-600 font-bold text-xl"
								>
									X
								</button>
							)}
						</div>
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
							<div className="flex flex-col">
								<label className="block text-sm font-medium text-slate-700 mb-1">
									School Logo
								</label>
								<div className="flex items-center gap-3 h-10">
									{tcData.school.schoolLogoUrl && (
										// eslint-disable-next-line @next/next/no-img-element -- data URL preview
										<img
											src={tcData.school.schoolLogoUrl}
											alt="School logo"
											className="h-10 w-10 object-contain border border-slate-300 rounded-md"
										/>
									)}
									<label className="cursor-pointer text-sm bg-slate-200 hover:bg-slate-300 text-slate-700 px-3 py-2 rounded-md font-semibold transition-colors">
										{tcData.school.schoolLogoUrl ? "Change" : "Upload"}
										<input
											type="file"
											accept="image/*"
											className="hidden"
											onChange={(e) => {
												handleLogoUpload(e.target.files?.[0]);
												e.target.value = "";
											}}
										/>
									</label>
									{tcData.school.schoolLogoUrl && (
										<button
											onClick={() => updateSchool("schoolLogoUrl", "")}
											className="text-sm font-semibold text-slate-500 hover:text-red-600 transition-colors"
										>
											Remove
										</button>
									)}
								</div>
							</div>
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
								onClick={handleSaveSchoolModal}
								disabled={saving}
								className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-6 rounded-md disabled:opacity-50"
							>
								{saving ? "Saving…" : "Save School Details"}
							</button>
						</div>
					</div>
				</div>
			)}
		</div>
	);
};

export default GenerateTCPage;
