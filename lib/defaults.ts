// /lib/defaults.ts

import { TCData, SchoolInfo, CertificateMeta, StudentInfo } from "./types";

export function getDefaults(): TCData {
    const dateToday = new Date();
    const date = `${dateToday.getFullYear()}-${String(dateToday.getMonth() + 1).padStart(2, "0")}-${String(dateToday.getDate()).padStart(2, "0")}`;

    // console.log(date);

    const defaultSchoolInfo: SchoolInfo = {
        schoolID: "",
        schoolName: "",
        schoolAddress: "",
        boardAffiliation: "CBSE",
        boardNameCustom: "",
        affiliationNumber: "",
        schoolCode: "",
        schoolPhone: "",
        schoolEmail: "",
        schoolLogoUrl: "",
        schoolSubtitle: "",
        schoolMedium: "English",
        schoolMediumCustom: "",
        recognitionStatus: "Recognised",
        recognitionStatusCustom: "",
        certificateTitle: "SCHOOL LEAVING CERTIFICATE",
        society: "",
        website: "",
        templateId: "slc",
        showHeaderLogo: true,
        showWatermark: false,
        showBackPage: false,
        qrPosition: "front",
    };
    const defaultCertificateMeta: CertificateMeta = {
        tcSerialNumber: "",
        bookNumber: "",
        admissionNumber: "",
        dateOfIssue: date,
    };
    const defaultStudentInfo: StudentInfo = {
        studentName: "",
        fatherName: "",
        motherName: "",
        guardianName: "",
        nationality: "",
        religion: "",
        casteCategory: "General",
        otherCasteCategory: "",
        dateOfBirth: "",
        dateOfBirthInWords: "",
        dateOfFirstAdmission: "",
        classOfFirstAdmission: "",
        dateOfLeaving: "",
        classAtLeaving: "",
        allDuesPaid: true,
        qualifiedForPromotion: true,
        totalWorkingDays: null,
        totalDaysPresent: null,
        nccScoutGuide: "",
        gamesAndExtracurricular: "",
        generalConduct: "",
        dateOfApplication: "",
        dateOfIssueOnCert: "",
        reasonForLeaving: "",
        otherRemarks: "",

        printedParent: "Father",

        // fields for SLC template
        session: "",
        pen: "",
        residentialAddress: "",
        gender: "Male",
        result: "Passed",
    };
    return {
        school: defaultSchoolInfo,
        meta: defaultCertificateMeta,
        student: defaultStudentInfo,
    };
}