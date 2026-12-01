// /lib/export/index.ts

import { TCLayout, PAGE } from "@/lib/templates";

export const FORMATS = ["PDF", "DOCX", "PNG"] as const;
export type Format = (typeof FORMATS)[number];

// A layout plus its images, pre-drawn as square PNG data URLs (watermark faded)
export type Rendered = { layout: TCLayout; logo?: string; watermark?: string };

// Draws an image contained in a square PNG: a uniform data URL for PDF/DOCX, and a compact one for uploads
export async function squarePng(src: string, faded = false, size = 600): Promise<string> {
	const img = new Image();
	img.crossOrigin = "anonymous";
	img.src = src;
	await img.decode();
	const k = Math.min(size / img.naturalWidth, size / img.naturalHeight);
	const w = img.naturalWidth * k;
	const h = img.naturalHeight * k;
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = size;
	const ctx = canvas.getContext("2d")!;
	if (faded) {
		ctx.globalAlpha = PAGE.watermark.opacity;
		ctx.filter = "grayscale(1)";
	}
	ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
	return canvas.toDataURL("image/png");
}

async function render(layout: TCLayout): Promise<Rendered> {
	if (!layout.logo) return { layout };
	const [logo, watermark] = await Promise.all([squarePng(layout.logo), squarePng(layout.logo, true)]);
	return { layout, logo, watermark };
}

function save(blob: Blob, filename: string) {
	const a = document.createElement("a");
	a.href = URL.createObjectURL(blob);
	a.download = filename;
	a.click();
	URL.revokeObjectURL(a.href);
}

// PNG captures the rendered preview pages (front, then back); PDF/DOCX are rebuilt from the layouts.
// Renderers are loaded on demand to keep them out of the initial bundle.
export async function downloadTC(format: Format, layouts: TCLayout[], nodes: HTMLElement[], name: string) {
	if (format === "PNG") {
		const { toBlob } = await import("html-to-image");
		const size = { width: Math.round((PAGE.width * 96) / 25.4), height: Math.round((PAGE.height * 96) / 25.4) };
		for (const [i, node] of nodes.entries()) {
			const blob = await toBlob(node, { pixelRatio: 2, ...size });
			if (blob) save(blob, `${name}${i ? "-back" : ""}.png`);
		}
		return;
	}
	const items = await Promise.all(layouts.map(render));
	const blob =
		format === "PDF"
			? await (await import("./pdf")).toPdf(items)
			: await (await import("./docx")).toDocx(items);
	save(blob, `${name}.${format.toLowerCase()}`);
}
