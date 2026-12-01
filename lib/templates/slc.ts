// /lib/templates/slc.ts

import { formatDateIndian, dateToWords } from "@/lib/date-utils";
import { generateAcknowledgement } from "@/lib/acknowledgement";
import type { Para, Template } from ".";

const upper = (s?: string) => s?.toUpperCase() ?? "";
const gap = (line: number): Para => ({ runs: [], line });

// School Leaving Certificate, modelled on local_docs/sample
export const slc: Template = {
	name: "School Leaving Certificate",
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
		const other = (v?: string, custom?: string) => (v === "Other" ? custom : v);
		const community = other(student.casteCategory, student.otherCasteCategory);
		const medium = other(school.schoolMedium, school.schoolMediumCustom);
		const status = other(school.recognitionStatus, school.recognitionStatusCustom);
		const band = medium && `. ${medium} Medium${status ? ` (${upper(status)})` : ""} .`;

		return {
			school: {
				name: school.schoolName,
				band,
				subtitle: school.schoolSubtitle,
				address: school.schoolAddress,
			},
			logo: school.schoolLogoUrl,
			showLogo: school.showHeaderLogo ?? true,
			showWatermark: !!school.showWatermark,
			backPage: !!school.showBackPage,
			title: upper(school.certificateTitle || "SCHOOL LEAVING CERTIFICATE"),
			note: "(To be filled in Block letters)",
			body: [
				{ runs: ["Class: ", { value: student.classAtLeaving }], tab: { at: 125, runs: ["Date of Issue: ", { value: formatDateIndian(meta.dateOfIssue) }] } },
				{ runs: ["Admission no. ", { value: meta.admissionNumber }], tab: { at: 125, runs: ["Session: ", { value: student.session }] } },
				{ runs: ["PEN: ", { value: student.pen }], line: 1.5 },
				gap(1.5),
				{ runs: ["Name of the Candidate: ", { value: student.studentName }] },
				{ runs: ["Mother’s Name: ", { value: student.motherName }] },
				{ runs: ["Father’s Name: ", { value: student.fatherName }] },
				{
					runs: ["Date of Birth: (dd/mm/yyyy)"],
					tab: { at: 60, runs: [{ value: formatDateIndian(student.dateOfBirth).replaceAll("-", " / ") }] },
					line: 1.5,
					after: 0,
				},
				{
					runs: ["(in words) ", { value: student.dateOfBirthInWords || dateToWords(student.dateOfBirth) }],
					indent: 22.5,
					line: 1.5,
					after: 0,
				},
				{ runs: ["Address: ", { value: student.residentialAddress }], line: 1.5 },
				{ runs: ["Religion/Community: ", { value: community }], tab: { at: 90, runs: ["Nationality: ", { value: student.nationality }] } },
				{
					runs: ["Date of Admission: ", { value: formatDateIndian(student.dateOfFirstAdmission) }],
					tab: { at: 90, runs: ["Date of Leaving: ", { value: formatDateIndian(student.dateOfLeaving) }] },
					line: 1,
				},
				gap(1),
				{ runs: ["Acknowledgement"], align: "center", bold: true, underline: true },
				{ runs: generateAcknowledgement({ school, meta, student }), align: "justify", after: 0 },
				gap(1.15),
				{
					runs: ["Certified that the above information is true in accordance with the school record."],
					align: "center",
					line: 2,
				},
				{ runs: ["Prepared by: _________________"] },
				{ runs: ["Issued by: ___________________"] },
				{ runs: ["Dated: ______________________"], tab: { at: 125, runs: ["Signature/Stamp of Principal"] }, after: 0 },
			],
		};
	},
};
