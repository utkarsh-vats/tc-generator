// /lib/storage.ts

import { TCData, SchoolInfo, SavedSchools } from "./types";
import { getDefaults } from "./defaults";
import { getSupabase } from "./supabase";

const storage_key = "tcdata";               // temporary storage key
const school_key = "tc_generator_school";   // pre-Supabase schools, kept only until imported

export type { SavedSchools };

export function isTCData(obj: unknown): obj is TCData {
    return (
        typeof obj === "object" &&
        obj !== null &&
        "school" in obj &&
        "meta" in obj &&
        "student" in obj &&
        typeof obj.school === "object" &&
        typeof obj.meta === "object" &&
        typeof obj.student === "object"
    );
}


export function saveFormData(data: TCData): void {
    if (typeof window !== "undefined") {
        localStorage.setItem(storage_key, JSON.stringify(data));
    }
}

export function loadFormData(): TCData | null {
    if (typeof window !== "undefined") {
        const raw_data = localStorage.getItem(storage_key);
        if (!raw_data) return null;
        try {
            const parsed_data = JSON.parse(raw_data);
            return isTCData(parsed_data) ? parsed_data : null;
        } catch (e) {
            console.error("Error parsing localStorage data:", e);
            return null;
        }
    }
    return null;
}

// Schools saved in this browser before Supabase; read once for the import offer
export function loadLocalSchools(): SavedSchools {
    if (typeof window === "undefined") return [];
    try {
        const parsed_data = JSON.parse(localStorage.getItem(school_key) || "[]");
        return Array.isArray(parsed_data) ? parsed_data : [];
    } catch (e) {
        console.error("Error parsing saved schools:", e);
        return [];
    }
}

// Keeps only the schools not yet imported (removes the key once all are done)
export function saveLocalSchools(schools: SavedSchools): void {
    if (schools.length) localStorage.setItem(school_key, JSON.stringify(schools));
    else localStorage.removeItem(school_key);
}

// Supabase errors are plain objects that log as {}; surface their message
export function errorMessage(e: unknown): string {
    return (e as { message?: string })?.message || String(e);
}

// ---- Supabase: school profiles (public.schools) and logos (private "logos" bucket) ----

const LOGOS = "logos";

// SchoolInfo field → schools column; id and logo are handled separately
const COLUMNS = {
    schoolName: "name",
    schoolAddress: "address",
    boardAffiliation: "board",
    boardNameCustom: "board_custom",
    affiliationNumber: "affiliation_number",
    schoolCode: "school_code",
    schoolPhone: "phone",
    schoolEmail: "email",
    schoolSubtitle: "subtitle",
    schoolMedium: "medium",
    schoolMediumCustom: "medium_custom",
    recognitionStatus: "recognition_status",
    recognitionStatusCustom: "recognition_status_custom",
    certificateTitle: "certificate_title",
    society: "society",
    website: "website",
    templateId: "template_id",
    showHeaderLogo: "show_header_logo",
    showWatermark: "show_watermark",
    showBackPage: "show_back_page",
    qrPosition: "qr_position",
} as const satisfies Partial<Record<keyof SchoolInfo, string>>;

const FIELDS = Object.keys(COLUMNS) as (keyof typeof COLUMNS)[];

function blobToDataUrl(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
    });
}

// Logos come back as data URLs, so the preview and exporters work unchanged
export async function loadSchools(): Promise<SavedSchools> {
    const sb = getSupabase();
    const { data, error } = await sb.from("schools").select("*").order("created_at");
    if (error) throw error;
    return Promise.all(
        data.map(async (row) => {
            const logo = row.logo_path ? (await sb.storage.from(LOGOS).download(row.logo_path)).data : null;
            return {
                ...getDefaults().school,
                ...Object.fromEntries(FIELDS.filter((f) => row[COLUMNS[f]] !== null).map((f) => [f, row[COLUMNS[f]]])),
                schoolID: row.id,
                schoolLogoUrl: logo ? await blobToDataUrl(logo) : "",
            };
        }),
    );
}

// Inserts or updates a school; its logo is mirrored to <user id>/<school id>.png
export async function saveSchool(school: SchoolInfo): Promise<SchoolInfo> {
    const sb = getSupabase();
    const { data: { session } } = await sb.auth.getSession();
    if (!session) throw new Error("Not signed in");

    const id = school.schoolID || crypto.randomUUID();
    const path = `${session.user.id}/${id}.png`;

    // Missing fields (older profiles) are left out so column defaults apply; empty strings clear to NULL
    const row = Object.fromEntries(
        FIELDS.filter((f) => school[f] !== undefined).map((f) => [COLUMNS[f], school[f] === "" ? null : school[f]]),
    );
    const { error } = await sb.from("schools").upsert({ ...row, id, logo_path: school.schoolLogoUrl ? path : null });
    if (error) throw error;

    // Row first, so a failed save never leaves an orphaned logo in the bucket
    if (school.schoolLogoUrl) {
        const logo = await (await fetch(school.schoolLogoUrl)).blob();
        const { error } = await sb.storage.from(LOGOS).upload(path, logo, { upsert: true, contentType: "image/png" });
        if (error) throw error;
    } else {
        await sb.storage.from(LOGOS).remove([path]);
    }
    return { ...school, schoolID: id };
}

// Format suggestions: the file goes to the private "suggestions" bucket, a row records it for review
export const SUGGESTION_TYPES = ".pdf,.docx,.png,.jpg,.jpeg,.webp";
export const SUGGESTION_MAX_MB = 10;

export async function submitFormatSuggestion(file: File, note: string, schoolId?: string): Promise<void> {
    const sb = getSupabase();
    const { data: { session } } = await sb.auth.getSession();
    if (!session) throw new Error("Not signed in");

    const path = `${session.user.id}/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]+/g, "_")}`;
    const { error: upload } = await sb.storage.from("suggestions").upload(path, file, { contentType: file.type || undefined });
    if (upload) throw upload;
    const { error } = await sb.from("format_suggestions").insert({ school_id: schoolId || null, file_path: path, file_name: file.name, note: note || null });
    if (error) throw error;
}

// ---- Account

// Signs in again with the current password before a sensitive change
async function verifyPassword(password: string) {
    const sb = getSupabase();
    const { data: { user } } = await sb.auth.getUser();
    if (!user?.email) throw new Error("Not signed in");
    const { error } = await sb.auth.signInWithPassword({ email: user.email, password });
    if (error) throw new Error("Password is incorrect.");
    return user;
}

export async function changePassword(current: string, next: string): Promise<void> {
    await verifyPassword(current);
    const { error } = await getSupabase().auth.updateUser({ password: next });
    if (error) throw error;
}

// Files go first (storage isn't cleared by the database), then the account; schools, saved
// certificates and suggestions are removed with it by ON DELETE CASCADE
export async function deleteAccount(password: string): Promise<void> {
    const sb = getSupabase();
    const user = await verifyPassword(password);
    for (const bucket of [LOGOS, "photos", "suggestions"]) {
        const { data: files, error } = await sb.storage.from(bucket).list(user.id, { limit: 1000 });
        if (error) throw error;
        if (files.length) {
            const { error } = await sb.storage.from(bucket).remove(files.map((f) => `${user.id}/${f.name}`));
            if (error) throw error;
        }
    }
    const { error } = await sb.rpc("delete_my_account");
    if (error) throw error;
    await sb.auth.signOut({ scope: "local" });
}

export function clearLocalData(): void {
    if (typeof window !== "undefined") {
        localStorage.removeItem(storage_key);
    }
}

export function clearAllLocalData(): void {
    if (typeof window !== "undefined") {
        localStorage.removeItem(storage_key);
        localStorage.removeItem(school_key);
    }
}


