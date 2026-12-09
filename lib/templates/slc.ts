// /lib/templates/slc.ts

import { formatDateIndian, dateToWords } from "@/lib/date-utils";
import { generateAcknowledgement } from "@/lib/acknowledgement";
import { PAGE, type Para, type Template, v } from "./model";
import { textWidth, wrapLines } from "./metrics";

const upper = (s?: string) => s?.toUpperCase() ?? "";
const gap = (line: number): Para => ({ runs: [], line });

// Measured from the sample in Word (mm for positions, pt for line heights)
const LOGO = { x: 8.94, y: 5.75, size: 34, textFrom: 33.4 }; // header text starts textFrom mm right of the margin
const H = { name: 36.6, band: 18.7, address: 19.3, addressAfter: 2.2, rule: 13.5, ruleAfter: 3.2, title: 18.1, note: 18.6 };
const MARGIN_X = 12.7;
const NAME = { size: 40, min: 28 }; // pt; a long name shrinks to fit one line, and wraps only below `min`

// School Leaving Certificate, modelled on local_docs/sample/2026_04_04_5_Deepanshu.docx
export const slc: Template = {
	name: "School Leaving Certificate (Classic)",
	version: 1,
	fields: [
		"studentName", "fatherName", "motherName", "guardianName", "dateOfBirth", "gender", "nationality",
		"casteCategory", "residentialAddress", "admissionNumber", "pen", "dateOfFirstAdmission", "dateOfLeaving",
		"classAtLeaving", "dateOfIssue", "result", "allDuesPaid", "printedParent",
	],
	build: ({ school, meta, student: raw }) => {
		// Block letters: names and address only
		const student = {
			...raw,
			studentName: upper(raw.studentName),
			fatherName: upper(raw.fatherName),
			motherName: upper(raw.motherName),
			guardianName: upper(raw.guardianName),
			residentialAddress: upper(raw.residentialAddress),
		};
		const other = (value?: string, custom?: string) => (value === "Other" ? custom : value);
		const community = other(student.casteCategory, student.otherCasteCategory);
		const medium = other(school.schoolMedium, school.schoolMediumCustom);
		const status = other(school.recognitionStatus, school.recognitionStatusCustom);
		const band = medium && `${medium} Medium${status ? ` (${upper(status)})` : ""}`;

		// Header lines sit beside the logo; the rule always clears the logo
		const logo = (school.showHeaderLogo ?? true) && school.schoolLogoUrl ? school.schoolLogoUrl : undefined;
		const left = logo ? LOGO.textFrom : 0;
		const width = PAGE.width - 2 * MARGIN_X - left; // header text column, mm
		const nameFull = textWidth(school.schoolName, "name", NAME.size);
		const nameSize = Math.max(NAME.min, Math.min(NAME.size, (NAME.size * width * 0.99) / nameFull));
		const name = wrapLines(school.schoolName, "name", nameSize, width);
		const nameHeight = name.length > 1 ? nameSize * 1.2 : (H.name * nameSize) / NAME.size; // wrapped lines need room for descenders
		const address = (school.schoolAddress || "").split("\n").flatMap((line) => wrapLines(line, "serif", 14, width));
		const beside = name.length * nameHeight + (band ? H.band : 0) + (school.schoolSubtitle ? H.band : 0) + address.length * H.address + H.addressAfter;
		const ruleBefore = logo ? Math.max(0, (LOGO.size * 72) / 25.4 - beside) : 0;
		const centred = { align: "center", left, after: 0 } as const;

		return {
			margin: { top: 7.5, x: MARGIN_X },
			base: { font: "text", size: 14, line: 1.15, after: 10 },
			value: { font: "value" },
			images: logo ? [{ src: logo, x: LOGO.x, y: LOGO.y, w: LOGO.size, h: LOGO.size }] : [],
			watermark: school.schoolLogoUrl,
			showWatermark: !!school.showWatermark,
			backPage: !!school.showBackPage,
			body: [
				...name.map((line): Para => ({ runs: [line], font: "name", size: nameSize, height: nameHeight, ...centred })),
				...(band ? [{ runs: [band], size: 16, height: H.band, band: "squircle", ...centred } as Para] : []),
				...(school.schoolSubtitle ? [{ runs: [school.schoolSubtitle], height: H.band, ...centred }] : []),
				...address.map((line, i): Para => ({
					runs: [line],
					font: "serif",
					height: H.address,
					...centred,
					after: i === address.length - 1 ? H.addressAfter : 0,
				})),
				{ runs: [], height: H.rule, before: ruleBefore, after: H.ruleAfter, rule: "solid" },
				{ runs: [upper(school.certificateTitle || "SCHOOL LEAVING CERTIFICATE")], size: 16, height: H.title, bold: true, underline: true, align: "center", after: 0 },
				{ runs: ["(To be filled in Block letters)"], height: H.note, align: "center" },

				{ runs: ["Class: ", v(student.classAtLeaving)], cols: [{ at: 125, runs: ["Date of Issue: ", v(formatDateIndian(meta.dateOfIssue))] }] },
				{ runs: ["Admission no. ", v(meta.admissionNumber)], cols: [{ at: 125, runs: ["Session: ", v(student.session)] }] },
				{ runs: ["PEN: ", v(student.pen)], line: 1.5 },
				gap(1.5),
				{ runs: ["Name of the Candidate: ", v(student.studentName)] },
				{ runs: ["Mother’s Name: ", v(student.motherName)] },
				{ runs: ["Father’s Name: ", v(student.fatherName)] },
				{
					runs: ["Date of Birth: (dd/mm/yyyy)"],
					cols: [{ at: 60, runs: [v(formatDateIndian(student.dateOfBirth).replaceAll("-", " / "))] }],
					line: 1.5,
					after: 0,
				},
				{
					runs: ["(in words) ", v(student.dateOfBirthInWords || dateToWords(student.dateOfBirth))],
					indent: 22.5,
					line: 1.5,
					after: 0,
				},
				{ runs: ["Address: ", v(student.residentialAddress)], line: 1.5 },
				{ runs: ["Religion/Community: ", v(community)], cols: [{ at: 90, runs: ["Nationality: ", v(student.nationality)] }] },
				{
					runs: ["Date of Admission: ", v(formatDateIndian(student.dateOfFirstAdmission))],
					cols: [{ at: 90, runs: ["Date of Leaving: ", v(formatDateIndian(student.dateOfLeaving))] }],
					line: 1,
				},
				gap(1),
				{ runs: ["Acknowledgement"], align: "center", bold: true, underline: true },
				{ runs: generateAcknowledgement({ school, meta, student }), align: "justify", after: 0 },
				gap(1.15),
				{ runs: ["Certified that the above information is true in accordance with the school record."], align: "center", line: 2 },
				{ runs: ["Prepared by: _________________"] },
				{ runs: ["Issued by: ___________________"] },
				{ runs: ["Dated: ______________________"], cols: [{ at: 125, runs: ["Signature/Stamp of Principal"] }], after: 0 },
			],
		};
	},
};
