// /lib/types.ts

export const BOARDS = ["CBSE", "ICSE", "UP Board", "Other"] as const;
export type BoardType = typeof BOARDS[number];

export const GENDERS = ["Male", "Female", "Other"] as const;
export type GenderType = typeof GENDERS[number];

export const RESULTS = ["Passed", "Failed"] as const;
export type ResultType = typeof RESULTS[number];

export const CASTE_CATEGORIES = ["General", "OBC", "SC", "ST", "Other"] as const;
export type CasteCategoryType = typeof CASTE_CATEGORIES[number];

export const MEDIUMS = ["English", "Hindi", "Other"] as const;
export type MediumType = typeof MEDIUMS[number];

export const RECOGNITION_STATUSES = ["Recognised", "Affiliated", "Other"] as const;
export type RecognitionStatusType = typeof RECOGNITION_STATUSES[number];

export const PRINTED_PARENT = ["Father", "Mother", "Guardian"] as const;
export type PrintedParentType = typeof PRINTED_PARENT[number];


export interface SchoolInfo {
	schoolID: string;
	schoolName: string;
	schoolAddress: string;
	boardAffiliation: BoardType;
	boardNameCustom?: string;
	affiliationNumber?: string;
	schoolCode?: string;
	schoolPhone?: string;
	schoolEmail?: string;
	schoolLogoUrl?: string;
	schoolSubtitle?: string;
	schoolMedium?: MediumType;
	schoolMediumCustom?: string;
	recognitionStatus?: RecognitionStatusType;
	recognitionStatusCustom?: string;
	certificateTitle?: string;
	society?: string;	// managing society / trust
	website?: string;
	templateId?: string;	// default certificate template
	showHeaderLogo?: boolean;
	showWatermark?: boolean;
	showBackPage?: boolean;
	qrPosition?: "front" | "back" | "off";	// verification QR on saved certificates
	showQr?: boolean;	// older saved certificates only (before qrPosition)
};

export type SavedSchools = SchoolInfo[];

export interface CertificateMeta {
	tcSerialNumber: string;
	bookNumber: string;
	admissionNumber: string;	//
	dateOfIssue: string;	//
	refNumber?: string;	// reference no. printed by some schools
};

export interface StudentInfo {
	studentName: string;	//
	fatherName: string;		//
	motherName: string;		//
	guardianName?: string;	//
	nationality: string;	//
	religion: string;		//
	casteCategory: CasteCategoryType;	//
	otherCasteCategory?: string;	//
	dateOfBirth: string;	//
	dateOfBirthInWords: string;	// **
	dateOfFirstAdmission: string;	//
	classOfFirstAdmission?: string;	//
	dateOfLeaving: string;	//
	classAtLeaving: string;	//
	allDuesPaid: boolean; // "Yes" | "No"	//
	qualifiedForPromotion: boolean; // "Yes" | "No"	//
	totalWorkingDays: number | null;	//
	totalDaysPresent: number | null;	//
	nccScoutGuide?: string;	//
	gamesAndExtracurricular?: string;	//
	generalConduct: string;	//
	dateOfApplication?: string;	//
	dateOfIssueOnCert: string;	//
	reasonForLeaving?: string;	//
	otherRemarks?: string;		//

	printedParent?: PrintedParentType;

	// fields for SLC template
	session?: string;	//
	pen?: string;	// Permanent Education Number
	residentialAddress?: string;	//
	gender?: GenderType;	//
	result?: ResultType;	//

	// fields for CBSE templates
	srn?: string;	// Student Registration Number
	classAtLeavingInWords?: string;
	lastExamResult?: string;	// e.g. "CBSE, March 2026 – Passed"
	failedInClass?: string;	// "No" / "Once" / "Twice"
	subjects?: string;	// comma-separated
	promotedToClass?: string;
	promotedToClassInWords?: string;
	duesPaidUpto?: string;	// month
	feeConcession?: string;

	// fields for the primary template
	studentCode?: string;
	district?: string;
	lastClassPassed?: string;
	photo?: string;	// data URL
};

export interface TCData {
	school: SchoolInfo;
	meta: CertificateMeta;
	student: StudentInfo;
};
