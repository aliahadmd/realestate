import { expect, test } from "@playwright/test";

test.describe("public marketplace", () => {
	test("discovers, searches, and opens a published listing", async ({ page }) => {
		await page.goto("/");
		await expect(page.getByRole("heading", { name: "Find the place that fits your life." })).toBeVisible();
		await page.getByPlaceholder("Search by city, neighborhood, or community").fill("London");
		await page.getByRole("button", { name: "Search" }).click();
		await expect(page).toHaveURL(/\/search\?q=London/);
		await expect(page.getByText("Aurora House Park").first()).toBeVisible();
		await page.getByRole("link", { name: "Aurora House Park" }).first().click({ force: true });
		await expect(page).toHaveURL(/\/listing\/aurora-house-park/);
		await expect(page.locator("h1").filter({ hasText: "Aurora House Park" })).toBeVisible();
		await expect(page.getByText("Quick booking")).toBeVisible();
	});

	test("keeps protected account routes behind login", async ({ page }) => {
		await page.goto("/admin");
		await expect(page).toHaveURL(/\/login/);
		await page.goto("/favorites");
		await expect(page).toHaveURL(/\/login/);
	});

	test("renders the mobile discovery layout", async ({ page, isMobile }) => {
		test.skip(!isMobile, "This assertion targets the mobile viewport project.");
		await page.goto("/");
		await expect(page.getByRole("button", { name: "Open navigation" })).toBeVisible();
		expect(page.viewportSize()?.width).toBeLessThan(500);
	});
});
