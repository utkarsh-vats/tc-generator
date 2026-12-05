// /components/fit-width.tsx

"use client";
import { ReactNode, useEffect, useRef, useState } from "react";

// Scales fixed-width content (e.g. an A4 page, `width` px) down to the available width, never above actual size.
// Uses transform rather than CSS zoom: Safari's zoom shrinks boxes but not text.
export function FitWidth(props: { width: number; children: ReactNode }) {
	const outer = useRef<HTMLDivElement>(null);
	const inner = useRef<HTMLDivElement>(null);
	const [box, setBox] = useState({ scale: 0, height: 0 });

	useEffect(() => {
		const observer = new ResizeObserver(() => {
			const scale = Math.min(1, outer.current!.clientWidth / props.width);
			const height = Math.ceil(inner.current!.offsetHeight * scale); // transform doesn't shrink the layout box
			setBox((b) => (b.scale === scale && b.height === height ? b : { scale, height }));
		});
		observer.observe(outer.current!);
		observer.observe(inner.current!);
		return () => observer.disconnect();
	}, [props.width]);

	// items-start: the content keeps its natural height, so setting the wrapper's height can't feed back into the measurement
	return (
		<div ref={outer} className="w-full flex justify-center items-start overflow-hidden" style={{ height: box.height || undefined }}>
			<div
				ref={inner}
				className="shrink-0"
				style={{ width: props.width, transform: `scale(${box.scale})`, transformOrigin: "top center", visibility: box.scale ? undefined : "hidden" }}
			>
				{props.children}
			</div>
		</div>
	);
}
