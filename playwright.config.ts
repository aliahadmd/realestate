import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
	testDir: "./test/browser",
	fullyParallel: true,
	use: { baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:8787", trace: "retain-on-failure" },
	webServer: process.env.PLAYWRIGHT_BASE_URL ? undefined : { command: "pnpm preview", port: 8787, reuseExistingServer: true, timeout: 120_000 },
	projects: [
		{ name: "chromium", use: { ...devices["Desktop Chrome"] } },
		{ name: "mobile", use: { ...devices["iPhone 13"], browserName: "chromium" } },
	],
});
