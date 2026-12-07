// /lib/templates/index.ts

import { slc } from "./slc";
import { cbseStyle1, cbseStyle2 } from "./cbse";
import { primary } from "./primary";
import type { Template } from "./model";

export * from "./model";

export const TEMPLATES = { slc, cbseStyle1, cbseStyle2, primary } satisfies Record<string, Template>;
export type TemplateId = keyof typeof TEMPLATES;
export const DEFAULT_TEMPLATE: TemplateId = "slc";

export const templateOf = (id?: string): Template =>
	TEMPLATES[id && id in TEMPLATES ? (id as TemplateId) : DEFAULT_TEMPLATE];

// Saved certificates name their template as "id@version". When a template's layout changes, move the old
// build here under its old ref (e.g. "slc@1") so certificates issued with it render exactly as before.
const ARCHIVED: Record<string, Template> = {};

export const templateRef = (id: string) => `${id}@${templateOf(id).version}`;

export function templateAt(ref: string): Template | undefined {
	const [id, version] = ref.split("@");
	const current = id in TEMPLATES ? TEMPLATES[id as TemplateId] : undefined;
	return current?.version === Number(version) ? current : ARCHIVED[ref];
}
