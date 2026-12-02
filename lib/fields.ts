// /lib/fields.ts

import {
	StudentInfo,
	CertificateMeta,
	GENDERS,
	RESULTS,
	PRINTED_PARENT,
	CASTE_CATEGORIES,
} from "./types";

// Form inputs for certificate data. Templates list the keys they print (Template.fields),
// and the form renders only those, in that order.
export type FieldKey = keyof StudentInfo | keyof CertificateMeta;

export interface FieldDef {
	label: string;
	meta?: boolean; // stored in CertificateMeta, otherwise StudentInfo
	type?: "text" | "date" | "number" | "yesno" | "photo";
	options?: readonly string[];
	other?: keyof StudentInfo; // free-text field used when "Other" is picked
	required?: boolean;
	wide?: boolean; // spans both form columns
	placeholder?: string;
}

export const FIELDS: Partial<Record<FieldKey, FieldDef>> = {
	bookNumber: { label: "Book Number", meta: true },
	tcSerialNumber: { label: "TC Serial Number", meta: true },
	refNumber: { label: "Ref. Number", meta: true },
	admissionNumber: { label: "Admission Number", meta: true, required: true },
	srn: { label: "SRN" },
	pen: { label: "PEN" },
	studentCode: { label: "Student Code" },
	studentName: { label: "Student Name", required: true },
	fatherName: { label: "Father Name", required: true },
	motherName: { label: "Mother Name", required: true },
	guardianName: { label: "Guardian Name" },
	photo: { label: "Student Photo", type: "photo" },
	dateOfBirth: { label: "Date of Birth", type: "date", required: true },
	gender: { label: "Gender", options: GENDERS, required: true },
	nationality: { label: "Nationality", required: true },
	religion: { label: "Religion" },
	casteCategory: { label: "Caste Category", options: CASTE_CATEGORIES, other: "otherCasteCategory", required: true },
	residentialAddress: { label: "Address", wide: true },
	district: { label: "District" },
	dateOfFirstAdmission: { label: "Date of Admission", type: "date", required: true },
	classOfFirstAdmission: { label: "Class of Admission" },
	dateOfLeaving: { label: "Date of Leaving", type: "date", required: true },
	lastClassPassed: { label: "Last Class Passed" },
	classAtLeaving: { label: "Class of Leaving", required: true },
	classAtLeavingInWords: { label: "Class of Leaving (in words)" },
	lastExamResult: { label: "Last Exam & Result", placeholder: "CBSE, March 2026 – Passed" },
	failedInClass: { label: "Failed in Same Class", placeholder: "No / Once / Twice" },
	subjects: { label: "Subjects Studied", wide: true, placeholder: "English, Hindi, Mathematics, Science, Social Science" },
	result: { label: "Result", options: RESULTS, required: true },
	qualifiedForPromotion: { label: "Promoted", type: "yesno", required: true },
	promotedToClass: { label: "Promoted to Class" },
	promotedToClassInWords: { label: "Promoted to Class (in words)" },
	allDuesPaid: { label: "All Dues Paid", type: "yesno", required: true },
	duesPaidUpto: { label: "Dues Paid Up To", placeholder: "March 2026" },
	feeConcession: { label: "Fee Concession" },
	printedParent: { label: "Printed Parent", options: PRINTED_PARENT, required: true },
	totalWorkingDays: { label: "Total Working Days", type: "number" },
	totalDaysPresent: { label: "Total Days Attended", type: "number" },
	nccScoutGuide: { label: "NCC / Scout / Guide" },
	gamesAndExtracurricular: { label: "Games & Extracurricular", wide: true },
	generalConduct: { label: "General Conduct" },
	dateOfApplication: { label: "Date of Application", type: "date" },
	dateOfIssue: { label: "Date of Issue", type: "date", meta: true, required: true },
	reasonForLeaving: { label: "Reason of Leaving", wide: true },
	otherRemarks: { label: "Remarks", wide: true },
};
