import { createFileRoute, notFound } from "@tanstack/react-router";
import  LayoutPreview  from "#/components/dashboard-rewrite";

export const Route = createFileRoute("/layout-preview")({
	beforeLoad: () => {
		if (!import.meta.env.DEV) {
			throw notFound();
		}
	},
	head: () => ({ meta: [{ title: "Layout-Vorschau · Selfmail" }] }),
	component: LayoutPreview,
});
