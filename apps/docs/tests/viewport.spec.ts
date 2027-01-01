/* eslint-disable unicorn/isolated-functions -- Playwright evaluate callbacks run in the browser. */
import { expect, test } from "@playwright/test";
import { readdirSync } from "node:fs";
import path from "node:path";

const buildDirectory = path.resolve(import.meta.dirname, "../../../dist/apps/docs");
const basePath = process.env.BASE_PATH ?? "";
const viewports = [
    { height: 800, name: "narrow mobile", width: 320 },
    { height: 812, name: "phone", width: 375 },
    { height: 1024, name: "tablet", width: 768 },
    { height: 800, name: "desktop", width: 1280 }
] as const;

function findGeneratedRoutes(directory = buildDirectory): string[] {
    return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
        const entryPath = path.join(directory, entry.name);
        if (entry.isDirectory()) {
            return findGeneratedRoutes(entryPath);
        }
        if (entry.name !== "index.html") {
            return [];
        }

        const relativeDirectory = path.relative(buildDirectory, directory).split(path.sep).join("/");
        return relativeDirectory ? `/${relativeDirectory}/` : "/";
    });
}

const routes = findGeneratedRoutes().toSorted((left, right) => left.localeCompare(right));

test("homepage explains Event Nest and links to the PostgreSQL tutorial", async ({ page }) => {
    await page.goto(`${basePath}/`);

    const heading = "Event sourcing for NestJS";
    const homeDescription =
        "Persist domain events and rebuild aggregate state in NestJS. Use PostgreSQL, MongoDB, or SQL Server as your event store.";
    const openGraphDescription = page.locator('meta[property="og:description"]');
    const twitterDescription = page.locator('meta[name="twitter:description"]');

    await expect(page.getByRole("heading", { exact: true, level: 1, name: heading })).toBeVisible();
    await expect(page).toHaveTitle("Event sourcing for NestJS - Event Nest");
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", heading);
    await expect(page.locator('meta[name="twitter:title"]')).toHaveAttribute("content", heading);
    await expect(openGraphDescription).toHaveAttribute("content", homeDescription);
    await expect(twitterDescription).toHaveAttribute("content", homeDescription);

    await page.getByRole("link", { exact: true, name: "Build an event-sourced NestJS app with PostgreSQL" }).click();
    await expect(page).toHaveURL(`${basePath}/build-your-first-aggregate/installation/`);
    await expect(page).toHaveTitle("NestJS Event Sourcing with PostgreSQL: A Tutorial | Event Nest");

    const tutorialDescription =
        "Build an event-sourced User aggregate with NestJS and PostgreSQL. Set up the event store, persist domain events, and rebuild state by replaying them.";
    await expect(openGraphDescription).toHaveAttribute("content", tutorialDescription);
    await expect(twitterDescription).toHaveAttribute("content", tutorialDescription);
});

test("the PostgreSQL adapter reference has a configuration-specific page title", async ({ page }) => {
    await page.goto(`${basePath}/storage/postgresql/`);

    await expect(page).toHaveTitle("PostgreSQL Event Store Configuration | Event Nest");
});

for (const viewport of viewports) {
    test(`generated pages fit the ${viewport.name} viewport`, async ({ page }) => {
        await page.setViewportSize(viewport);

        for (const route of routes) {
            await test.step(route, async () => {
                const response = await page.goto(`${basePath}${route}`);
                const loaded = response?.ok() ?? false;
                expect.soft(loaded, `Expected ${route} to load successfully`).toBe(true);
                if (!loaded) {
                    return;
                }

                const dimensions = await page.evaluate(() => ({
                    clientWidth: document.documentElement.clientWidth,
                    scrollWidth: document.documentElement.scrollWidth
                }));

                expect
                    .soft(
                        dimensions.scrollWidth,
                        `${route} overflows by ${dimensions.scrollWidth - dimensions.clientWidth}px at ${viewport.width}px`
                    )
                    .toBeLessThanOrEqual(dimensions.clientWidth);
            });
        }
    });
}
