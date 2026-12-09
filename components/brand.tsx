// /components/brand.tsx

"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";

// The "TC Generator" wordmark: links to the landing page, or to the dashboard when signed in
export function Brand(props: { className?: string; onClick?: () => void }) {
	const [href, setHref] = useState("/");
	useEffect(() => {
		getSupabase()
			.auth.getSession()
			.then(({ data }) => data.session && setHref("/generate"));
	}, []);
	return (
		<Link href={href} onClick={props.onClick} className={props.className}>
			TC Generator
		</Link>
	);
}
