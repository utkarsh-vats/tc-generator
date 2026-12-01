// /lib/acknowledgement.ts

import { TCData } from "./types";
import { formatDateIndian } from "./date-utils";
import type { Run } from "./templates";

// A session ends on 31 March of its second year ("2025 - 2026" → 2026-03-31).
// Without a session, assume the one containing the leaving date.
function completedSession(leaving: string, session?: string): boolean {
    if (!leaving) return true;
    const d = new Date(leaving);
    const start =
        Number(session?.match(/\d{4}/)?.[0]) ||
        (d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1);
    return leaving >= `${start + 1}-03-31`;
}

// One paragraph of runs; filled-in data is marked { value } (printed in the typewriter font)
export function generateAcknowledgement(data: TCData): Run[] {
    const { student } = data;
    // Missing values print as a blank line in the text font (thinner underscores than Courier)
    const v = (value?: string | number): Run => (value ? { value: String(value) } : "____");

    const pronoun = student.gender === "Female" ? "She" : "He";
    const childOf = student.gender === "Female" ? "D/o" : "S/o";

    const printedParent = student.printedParent || "Father";
    let parentName = student.fatherName;
    let honorific = "Shri. ";

    if (printedParent === "Mother") {
        parentName = student.motherName;
        honorific = "Smt. ";
    } else if (printedParent === "Guardian") {
        parentName = student.guardianName || "";
        honorific = "";
    }

    const className = v(student.classAtLeaving);
    const admDate = v(formatDateIndian(student.dateOfFirstAdmission));
    const leaveDate = v(formatDateIndian(student.dateOfLeaving));
    const leaveYear = v(student.dateOfLeaving && new Date(student.dateOfLeaving).getFullYear());
    const completed = completedSession(student.dateOfLeaving, student.session);

    const intro: Run[] = ["Certified that ", v(student.studentName), ` ${childOf} ${honorific}`, v(parentName)];
    const first: Run[] = completed
        ? [...intro, " has studied in this school from ", admDate, " to ", leaveDate, "."]
        : [...intro, " was studying in Class ", className, " of this school from ", admDate, " to ", leaveDate, "."];
    const second: Run[] = [
        ...(student.allDuesPaid ? [` ${pronoun} has paid all dues/sums to this school.`] : []),
        ...(completed
            ? [` ${pronoun} ${student.result === "Failed" ? "failed" : "passed"} in Class `, className, " in the year ", leaveYear, "."]
            : []),
    ];

    return [...first, ...second];
}
