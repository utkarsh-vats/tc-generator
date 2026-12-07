// /lib/templates/primary.ts

import { formatDateIndian, formatDateLong } from "@/lib/date-utils";
import { type Para, type Template, v } from "./model";

// Primary-school SLC with a student photo and a tear-off acknowledgement slip
// (local_docs/sample/sample2.webp)

const upper = (s?: string) => s?.toUpperCase() ?? "";
const VALUE_AT = 40; // mm: value column
const LINE = "..................................................";

export const primary: Template = {
	name: "Primary with Photo & Receipt",
	version: 1,
	fields: [
		"studentName", "studentCode", "fatherName", "motherName", "residentialAddress", "district", "dateOfBirth",
		"lastClassPassed", "classAtLeaving", "reasonForLeaving", "dateOfLeaving", "photo",
	],
	build: ({ school, student: s }) => {
		const logo = ((school.showHeaderLogo ?? true) && school.schoolLogoUrl) || undefined;
		const row = (label: string, value?: string, bold = false): Para => ({
			runs: [label],
			bold,
			cols: [{ at: VALUE_AT, runs: [v(upper(value))], leader: true }],
		});
		const lastAttended = s.classAtLeaving && `${s.classAtLeaving}${s.session ? ` (Academic Session: ${s.session})` : ""}`;
		// "Date ....." on the left, a signature line with caption lines on the right
		const signature = (caption: string[], before: number): Para[] => [
			{ runs: ["Date "], leader: true, cols: [{ at: 50, runs: [] }, { at: 110, align: "center", runs: [LINE] }], before },
			...caption.map((text): Para => ({ runs: [""], cols: [{ at: 110, align: "center", runs: [text] }], line: 1 })),
		];

		return {
			margin: { top: 8, x: 18 },
			base: { font: "sans", size: 10.5, line: 1.6, after: 0 },
			value: { font: "sans", bold: true },
			images: [
				...(logo ? [{ src: logo, x: 92.5, y: 8, w: 25, h: 25 }] : []),
				{ src: s.photo, x: 156, y: 64, w: 24, h: 25, frame: "Affix\nPhoto" },
			],
			watermark: school.schoolLogoUrl,
			showWatermark: !!school.showWatermark,
			backPage: !!school.showBackPage,
			body: [
				{ runs: [upper(school.schoolName)], bold: true, size: 21, align: "center", height: 26, before: logo ? 74 : 0 },
				...(school.schoolCode ? [{ runs: [`(UDISE CODE : ${school.schoolCode})`], bold: true, size: 9, align: "center", height: 12 } as Para] : []),
				...(school.society ? [{ runs: [upper(school.society)], bold: true, size: 9, align: "center", height: 12 } as Para] : []),
				...(school.schoolAddress || "").split("\n").map((line): Para => ({ runs: [upper(line)], bold: true, size: 9, align: "center", height: 12 })),
				{ runs: [], height: 6, rule: "solid", after: 18 },
				{ runs: [school.certificateTitle ? school.certificateTitle.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) : "School Leaving Certificate"], size: 19, align: "center", height: 24, after: 30 },

				row("Student's Name", s.studentName, true),
				row("Student Code", s.studentCode),
				row("Father's Name", s.fatherName),
				row("Mother's Name", s.motherName),
				row("Address", s.residentialAddress),
				row("District", s.district),
				{ runs: ["Date of birth as recorded in the"], line: 1.1, before: 4 },
				row("Admission Register", formatDateLong(s.dateOfBirth)),
				row("Last Class Passed", s.lastClassPassed),
				row("Last Class Attended", lastAttended),

				{ runs: ["REASON FOR SCHOOL LEAVING :"], bold: true, before: 10 },
				{ runs: [v(s.reasonForLeaving)], left: 6, size: 9.5 },
				{ runs: ["Certified that the student has been transferred on ", v(formatDateIndian(s.dateOfLeaving)), "."], left: 6 },
				...signature(["Head of Institution", "with Office Seal"], 22),

				{ runs: [], height: 10, rule: "dashed", after: 16 },
				{ runs: ["Acknowledgement on receipt of Transfer Certificate"], bold: true, size: 13, align: "center", after: 16 },
				row("Student Name", s.studentName),
				row("Father's Name", s.fatherName),
				{
					runs: ["Student Code"],
					cols: [
						{ at: VALUE_AT, runs: [v(upper(s.studentCode))], leader: true },
						{ at: 100, runs: ["Last Class Attended"] },
						{ at: 135, runs: [v(upper(s.classAtLeaving))], leader: true },
					],
				},
				...signature(["Signature of Guardian"], 24),
			],
		};
	},
};
