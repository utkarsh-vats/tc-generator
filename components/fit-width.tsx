// /components/fit-width.tsx

"use client";
import { ReactNode, useEffect, useRef, useState } from "react";

// Scales fixed-width content (e.g. an A4 page, `width` px) down to the available width, never above actual size
export function FitWidth(props: { width: number; children: ReactNode }) {
	const ref = useRef<HTMLDivElement>(null);
	const [scale, setScale] = useState(0);

	useEffect(() => {
		const observer = new ResizeObserver(([e]) => setScale(Math.min(1, e.contentRect.width / props.width)));
		observer.observe(ref.current!);
		return () => observer.disconnect();
	}, [props.width]);

	return (
		<div ref={ref} className="w-full overflow-hidden">
			<div style={{ width: props.width, zoom: scale || 1, visibility: scale ? undefined : "hidden" }}>{props.children}</div>
		</div>
	);
}
