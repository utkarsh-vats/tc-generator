// /lib/templates/cbse.ts

import { formatDateIndian, dateToWords } from "@/lib/date-utils";
import { CertificateMeta, SchoolInfo, StudentInfo, TCData } from "@/lib/types";
import type { FieldKey } from "@/lib/fields";
import { type Para, type TCLayout, type Template, v } from "./model";

// The CBSE-style numbered TC (local_docs/sample/sample3.jpg = style 1, sample4.jpg = style 2).
// Both share the item list; they differ in header, title, numbering row and signatures.

const upper = (s?: string) => s?.toUpperCase() ?? "";
const titleCase = (s: string) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
const date = formatDateIndian;
const yesNo = (b?: boolean) => (b ? "Yes" : "No");
const HANG = 8; // mm from the number to the item text
const centre = (at: number, text: string) => ({ at, align: "center" as const, runs: [text] });

const BOARD_NAMES: Record<string, string> = {
	CBSE: "Central Board of Secondary Education, New Delhi",
	ICSE: "Council for the Indian School Certificate Examinations, New Delhi",
	"UP Board": "Board of High School and Intermediate Education, Uttar Pradesh",
};

const FIELDS: FieldKey[] = [
	"bookNumber", "tcSerialNumber", "admissionNumber", "studentName", "fatherName", "guardianName", "motherName",
	"nationality", "casteCategory", "dateOfFirstAdmission", "classOfFirstAdmission", "dateOfBirth", "classAtLeaving",
	"classAtLeavingInWords", "lastExamResult", "failedInClass", "subjects", "qualifiedForPromotion", "promotedToClass",
	"promotedToClassInWords", "duesPaidUpto", "feeConcession", "totalWorkingDays", "totalDaysPresent", "nccScoutGuide",
	"gamesAndExtracurricular", "generalConduct", "dateOfApplication", "dateOfIssue", "reasonForLeaving", "otherRemarks",
];

function items(s: StudentInfo, m: CertificateMeta, style: 1 | 2): Para[] {
	const item = (label: string, value?: string | number | null): Para => ({ runs: [`${label} `, v(value)], leader: true });
	const sub = (p: Para): Para => ({ leader: true, ...p });
	const subjects = (s.subjects ?? "").split(",").map((x) => x.trim());
	const subject = (i: number) => [`${i + 1}. `, v(subjects[i])];
	const scst = s.casteCategory === "SC" || s.casteCategory === "ST" ? `Yes (${s.casteCategory})` : "No";
	const firstAdmission = [date(s.dateOfFirstAdmission), s.classOfFirstAdmission && `Class ${s.classOfFirstAdmission}`].filter(Boolean).join(", ");
	const dobWords = s.dateOfBirthInWords || dateToWords(s.dateOfBirth);

	const list: Para[][] = [
		[item("Name of Pupil", upper(s.studentName))],
		[item("Father’s/Guardian’s Name", upper(s.fatherName || s.guardianName))],
		...(style === 1 ? [[item("Mother’s Name", upper(s.motherName))]] : []),
		[item("Nationality", s.nationality)],
		[item("Whether the candidate belongs to Schedule Caste or Schedule Tribe", scst)],
		[item("Date of first admission in the School with class", firstAdmission)],
		[
			style === 1
				? { runs: ["Date of Birth (in Christian Era) according to Admission Register "], leader: true }
				: { runs: ["Date of birth (in Christian Era) according to Admission Register"] },
			sub({ runs: ["(in figures) ", v(date(s.dateOfBirth))], cols: [{ at: 75, runs: ["(in words) ", v(dobWords)], leader: true }] }),
		],
		style === 1
			? [{ ...item("Class in which the pupil last studied (in figures)", s.classAtLeaving), cols: [{ at: 125, runs: ["(in words) ", v(s.classAtLeavingInWords)], leader: true }] }]
			: [item("Class in which the pupil last studied (in figures)", s.classAtLeaving), sub({ runs: ["(in words) ", v(s.classAtLeavingInWords)] })],
		style === 1
			? [item("School/Board Annual examination last taken with result", s.lastExamResult)]
			: [{ runs: ["School/Board Annual examination last taken with result"] }, sub({ runs: [v(s.lastExamResult)] })],
		[item("Whether failed, if so once/twice in the same class", s.failedInClass)],
		style === 1
			? [
					{ runs: ["Subjects studied: ", ...subject(0)], leader: true, cols: [{ at: 95, runs: subject(1), leader: true }] },
					sub({ runs: subject(2), cols: [{ at: 65, runs: subject(3), leader: true }, { at: 125, runs: subject(4), leader: true }] }),
				]
			: [{ runs: ["Subjects Studied: ", ...subject(0)], leader: true, cols: [70, 97, 127, 151].map((at, i) => ({ at, runs: subject(i + 1), leader: true })) }],
		[
			item("Whether qualified for promotion to the higher class", yesNo(s.qualifiedForPromotion)),
			sub({ runs: ["If so, to which class (in fig.) ", v(s.promotedToClass)], cols: [{ at: 100, runs: ["(in words) ", v(s.promotedToClassInWords)], leader: true }] }),
		],
		[item("Month upto which the (pupil has paid) school dues paid", s.duesPaidUpto)],
		style === 1
			? [item("Any fee concession availed of: if so, the nature of such concession", s.feeConcession)]
			: [{ runs: ["Any fee concession availed of : if so, state the nature of such"] }, sub({ runs: ["concession ", v(s.feeConcession)] })],
		[item("Total No. of working days", s.totalWorkingDays)],
		[item("Total No. of working days present", s.totalDaysPresent)],
		[item("Whether NCC Cadet/Boy Scout/Girl Guide (details may be given)", s.nccScoutGuide)],
		[
			{ runs: ["Games played or extra curricular activities in which the pupil usually took part"] },
			sub({ runs: ["(mention achievement level therein) ", v(s.gamesAndExtracurricular)] }),
		],
		[item("General conduct", s.generalConduct)],
		[item("Date of application for certificate", date(s.dateOfApplication ?? ""))],
		[item("Date of issue of certificate", date(m.dateOfIssue))],
		[item("Reasons for leaving the school", s.reasonForLeaving)],
		[item("Any other remarks", s.otherRemarks)],
	];
	return list.flatMap((paras, i) => paras.map((p, j) => ({ ...p, left: HANG, ...(j === 0 ? { num: `${i + 1}.` } : {}) })));
}

const contact = (label: string, value?: string) => (value ? `${label}${value}` : "");
const oneLine = (address?: string) => (address || "").replace(/,?\s*\n\s*/g, ", ");
const board = (school: SchoolInfo) =>
	school.boardAffiliation === "Other" ? school.boardNameCustom : BOARD_NAMES[school.boardAffiliation];

function layout(data: TCData, style: 1 | 2, header: Para[], images: TCLayout["images"], rows: Para[], signatures: Para[]): TCLayout {
	const { school, meta, student } = data;
	return {
		margin: { top: style === 1 ? 10 : 8, x: 15 },
		base: { font: "sans", size: 11.5, line: 1.3, after: 0 },
		value: { font: "sans", bold: true },
		images,
		watermark: school.schoolLogoUrl,
		showWatermark: !!school.showWatermark,
		backPage: !!school.showBackPage,
		body: [...header, ...rows, ...items(student, meta, style), ...signatures],
	};
}

const headerLogo = (school: SchoolInfo) => ((school.showHeaderLogo ?? true) && school.schoolLogoUrl) || undefined;
const titleOf = (school: SchoolInfo) => titleCase(school.certificateTitle || "School Leaving Certificate");

// Style 1: society line, centred name with a small crest, contact lines, affiliation bar, Ref. No.
export const cbseStyle1: Template = {
	name: "CBSE Numbered (Style 1)",
	version: 1,
	fields: ["refNumber", ...FIELDS],
	build: (data) => {
		const { school, meta } = data;
		const logo = headerLogo(school);
		const header: Para[] = [
			...(school.society ? [{ runs: [school.society], bold: true, size: 12, align: "center", height: 15 } as Para] : []),
			{ runs: [school.schoolName], font: "serif", size: 26, align: "center", height: 32 },
			{
				runs: [[oneLine(school.schoolAddress), contact("Ph: ", school.schoolPhone)].filter(Boolean).join("      ")],
				bold: true,
				size: 12,
				align: "center",
				height: 15,
			},
			{
				runs: [[contact("Website: ", school.website), contact("E-mail: ", school.schoolEmail)].filter(Boolean).join("            ")],
				size: 9.5,
				align: "center",
				height: 13,
			},
			{
				runs: [contact("Affiliation No: ", school.affiliationNumber && `${school.affiliationNumber} ${school.boardAffiliation}`)],
				cols: [{ at: 90, align: "right", runs: [contact("School Code: ", school.schoolCode && `${school.schoolCode} ${school.boardAffiliation}`)] }],
				bold: true,
				size: 9.5,
				height: 13,
				rule: "solid",
			},
			{ runs: ["Ref. No : ", v(meta.refNumber)], leader: true, cols: [{ at: 60, runs: [] }, { at: 130, runs: ["Dated: ", v(date(meta.dateOfIssue))], leader: true }], bold: true, size: 9.5, height: 14, before: 2 },
			{ runs: [titleOf(school)], size: 20, bold: true, italic: true, underline: true, align: "center", height: 26, before: 8, after: 10 },
		];
		const rows: Para[] = [
			{
				runs: ["Book no ", v(meta.bookNumber)],
				leader: true,
				cols: [{ at: 55, runs: [] }, { at: 62, runs: ["Sl no ", v(meta.tcSerialNumber)], leader: true }, { at: 110, runs: [] }, { at: 125, runs: ["Admission No ", v(meta.admissionNumber)], leader: true }],
				after: 8,
			},
		];
		const signatures: Para[] = [
			{ runs: ["Signature of"], cols: [centre(55, "Checked by"), centre(150, "Principal")], before: 30 },
			{ runs: ["Class teacher"], cols: [centre(55, "(Full Name.............................................)"), centre(150, "SEAL")], size: 10 },
			{ runs: [""], cols: [centre(55, "(Designation........................................)"), { at: 150, runs: [] }], size: 10 },
		];
		// Small crest beside the name, clear of the address line below it
		const images = logo ? [{ src: logo, x: 28, y: school.society ? 14.8 : 9.5, w: 12, h: 12 }] : [];
		return layout(data, 1, header, images, rows, signatures);
	},
};

// Style 2: large crest left of a bold name, affiliation in the top corner, title in a black pill, SRN
export const cbseStyle2: Template = {
	name: "CBSE Numbered (Style 2)",
	version: 1,
	fields: [...FIELDS.slice(0, 2), "srn", ...FIELDS.slice(2).filter((f) => f !== "motherName")],
	build: (data) => {
		const { school, meta } = data;
		const logo = headerLogo(school);
		const left = logo ? 34 : 0;
		const beside = { align: "center", left } as const;
		const header: Para[] = [
			{
				runs: [[contact("Affiliation No. : ", school.affiliationNumber), contact("School Code. : ", school.schoolCode)].filter(Boolean).join(", ")],
				size: 10,
				align: "right",
				height: 12,
			},
			{ runs: [upper(school.schoolName)], bold: true, size: 34, height: 36, ...beside },
			...(board(school) ? [{ runs: [`(Affiliated to ${board(school)})`], size: 12, height: 14, ...beside }] : []),
			...(school.society ? [{ runs: [`(Under ${school.society})`], size: 12, height: 14, ...beside }] : []),
			{ runs: [upper(oneLine(school.schoolAddress))], font: "text", bold: true, size: 13, height: 16, ...beside },
			{
				runs: [[contact("E-mail : ", school.schoolEmail), contact("PH : ", school.schoolPhone)].filter(Boolean).join("   |   ")],
				font: "text",
				size: 12,
				height: 15,
				...beside,
			},
			{ runs: [titleOf(school)], font: "text", size: 19, bold: true, band: "pill", align: "center", height: 26, before: 12, after: 10 },
		];
		const rows: Para[] = [
			{
				runs: ["Book No ", v(meta.bookNumber)],
				leader: true,
				cols: [
					{ at: 44, runs: ["Sr. No ", v(meta.tcSerialNumber)], leader: true },
					{ at: 88, runs: ["SRN ", v(data.student.srn)], leader: true },
					{ at: 130, runs: ["Admission No ", v(meta.admissionNumber)], leader: true },
				],
				after: 2,
			},
		];
		const signatures: Para[] = [
			{ runs: ["Signature of"], align: "center", cols: [centre(45, "Prepared by"), centre(88, "Check by"), centre(145, "Principal")], before: 30 },
			{ runs: ["Class teacher"], align: "center", cols: [centre(45, ""), centre(88, "(State full name"), centre(145, "Seal")] },
			{ runs: [""], cols: [{ at: 45, runs: [] }, centre(88, "and designation)"), { at: 145, runs: [] }] },
		];
		const images = logo ? [{ src: logo, x: 13, y: 9, w: 33, h: 33 }] : [];
		return layout(data, 2, header, images, rows, signatures);
	},
};
