// /components/analytics.tsx

"use client";
import { Analytics as VercelAnalytics, type BeforeSendEvent } from "@vercel/analytics/next";

// Page views go to Vercel Analytics without anything sensitive in the URL: auth links carry tokens in the
// hash/query, so only utm_* parameters (campaign tracking) are kept.
function clean(event: BeforeSendEvent): BeforeSendEvent {
	const url = new URL(event.url);
	url.hash = "";
	for (const key of [...url.searchParams.keys()]) if (!key.startsWith("utm_")) url.searchParams.delete(key);
	return { ...event, url: url.toString() };
}

export function Analytics() {
	return <VercelAnalytics beforeSend={clean} />;
}
