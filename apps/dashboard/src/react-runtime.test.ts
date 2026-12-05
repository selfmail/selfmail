import { createRequire } from "node:module";
import { expect, it } from "vitest";

// Match external SSR dependencies instead of letting Vitest deduplicate React.
const require = createRequire(import.meta.url);
const React = require("react") as typeof import("react");
const { renderToString } =
	require("react-dom/server") as typeof import("react-dom/server");
const { QueryClient, QueryClientProvider } =
	require("@tanstack/react-query") as typeof import("@tanstack/react-query");

it("server-renders React Query with the dashboard React runtime", () => {
	const html = renderToString(
		React.createElement(QueryClientProvider, {
			client: new QueryClient(),
			children: React.createElement("span", null, "Dashboard"),
		}),
	);

	expect(html).toBe("<span>Dashboard</span>");
});
