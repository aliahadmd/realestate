import { cloudflareTest } from "@cloudflare/vitest-pool-workers";
import { readD1Migrations } from "@cloudflare/vitest-pool-workers";
import { defineConfig } from "vitest/config";

const migrations = await readD1Migrations(new URL("./drizzle", import.meta.url).pathname);

export default defineConfig({
	define: { __TEST_D1_MIGRATIONS__: JSON.stringify(migrations) },
	plugins: [cloudflareTest({ wrangler: { configPath: "./wrangler.jsonc" } })],
	test: {
		fileParallelism: false,
		include: ["test/**/*.spec.ts"],
		exclude: ["test/browser/**"],
	},
});
