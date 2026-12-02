// /lib/export/index.ts

import { TCLayout, PAGE } from "@/lib/templates";

export const FORMATS = ["PDF", "DOCX", "PNG"] as const;
export type Format = (typeof FORMATS)[number];

// A layout whose images are resolved to PNG data URLs, plus the faded watermark
export type Rendered = { layout: TCLayout; watermark?: string };

const canvas = (aspect: number, size: number) => {
	const c = document.createElement("canvas");
	c.width = size;
	c.height = Math.round(size / aspect);
	return [c, c.getContext("2d")!] as const;
};

// Draws an image contained in a PNG of the given aspect (width / height): a uniform data URL
// for PDF/DOCX, and a compact one for uploads
export async function containPng(src: string, aspect = 1, faded = false, size = 600): Promise<string> {
	const img = new Image();
	img.crossOrigin = "anonymous";
	img.src = src;
	await img.decode();
	const [c, ctx] = canvas(aspect, size);
	const k = Math.min(c.width / img.naturalWidth, c.height / img.naturalHeight);
	const w = img.naturalWidth * k;
	const h = img.naturalHeight * k;
	if (faded) {
		ctx.globalAlpha = PAGE.watermark.opacity;
		ctx.filter = "grayscale(1)";
	}
	ctx.drawImage(img, (c.width - w) / 2, (c.height - h) / 2, w, h);
	return c.toDataURL("image/png");
}

// Empty placeholder box (e.g. "Affix Photo") as a PNG, so PDF/DOCX draw it like the preview
function framePng(label: string, aspect: number): string {
	const [c, ctx] = canvas(aspect, 300);
	ctx.strokeStyle = "black";
	ctx.lineWidth = 3;
	ctx.strokeRect(1.5, 1.5, c.width - 3, c.height - 3);
	ctx.fillStyle = "#64748b";
	ctx.font = "34px sans-serif";
	ctx.textAlign = "center";
	const lines = label.split("\n");
	lines.forEach((line, i) => ctx.fillText(line, c.width / 2, c.height / 2 + (i - (lines.length - 1) / 2) * 40 + 12));
	return c.toDataURL("image/png");
}

async function render(layout: TCLayout): Promise<Rendered> {
	const images = await Promise.all(
		layout.images.map(async (img) => ({
			...img,
			src: img.src ? await containPng(img.src, img.w / img.h) : img.frame ? framePng(img.frame, img.w / img.h) : undefined,
		})),
	);
	const watermark = layout.watermark && (await containPng(layout.watermark, 1, true));
	return { layout: { ...layout, images }, watermark };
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
