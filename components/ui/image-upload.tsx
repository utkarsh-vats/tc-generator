// /components/ui/image-upload.tsx

/* eslint-disable @next/next/no-img-element -- data URL preview */
import { containPng } from "@/lib/export";

export interface ImageUploadProps {
	label: string;
	value: string;
	onChange: (dataUrl: string) => void;
	aspect?: number; // width / height of the stored image
}

// Upload / Change / Remove with a thumbnail; images are redrawn as compact PNG data URLs
export function ImageUpload(props: ImageUploadProps) {
	const upload = async (file?: File) => {
		if (!file) return;
		const url = URL.createObjectURL(file);
		try {
			props.onChange(await containPng(url, props.aspect));
		} catch {
			alert("Could not read that image. Try a PNG or JPG file.");
		} finally {
			URL.revokeObjectURL(url);
		}
	};

	return (
		<div className="flex flex-col">
			<label className="block text-sm font-medium text-slate-700 mb-1">{props.label}</label>
			<div className="flex items-center gap-3 h-10">
				{props.value && (
					<img
						src={props.value}
						alt={props.label}
						className="h-10 w-10 object-contain border border-slate-300 rounded-md"
					/>
				)}
				<label className="cursor-pointer text-sm bg-slate-200 hover:bg-slate-300 text-slate-700 px-3 py-2 rounded-md font-semibold transition-colors">
					{props.value ? "Change" : "Upload"}
					<input
						type="file"
						accept="image/*"
						className="hidden"
						onChange={(e) => {
							upload(e.target.files?.[0]);
							e.target.value = "";
						}}
					/>
				</label>
				{props.value && (
					<button
						type="button"
						onClick={() => props.onChange("")}
						className="text-sm font-semibold text-slate-500 hover:text-red-600 transition-colors"
					>
						Remove
					</button>
				)}
			</div>
		</div>
	);
}
