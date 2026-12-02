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
