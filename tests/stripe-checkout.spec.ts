import { randomUUID } from "node:crypto";
import test, { expect, Page } from "@playwright/test";
import RegisterPage from "../pages/RegisterPage";
import LoginPage from "../pages/LoginPage";

const enabled = process.env.STRIPE_E2E === "1";
const productID = process.env.STRIPE_E2E_PRODUCT_ID;

test.use({ trace: "off", screenshot: "off", video: "off" });

test.describe("Stripe sandbox checkout", () => {
    test.skip(!enabled, "Set STRIPE_E2E=1 to run the real Stripe sandbox tests");
    test.setTimeout(120_000);

    test.beforeEach(async ({ page }) => {
        expect(productID, "Set STRIPE_E2E_PRODUCT_ID to a dedicated test product ID").toMatch(/^[1-9]\d*$/);

        const email = `stripe-e2e-${productID}-${randomUUID()}@example.test`;
        const registerPage = await RegisterPage.new(page);
        await registerPage.register({
            email,
            password: "Password123!",
            firstName: "Stripe",
            lastName: "Test"
        });
        const loginPage = await LoginPage.new(page);
        await loginPage.login({ email, password: "Password123!" });
        await page.goto(`/products/${productID}`);
        await page.getByTestId("add-to-basket-button").click();
        await page.goto("/basket");
        await expect(page.getByTestId("product")).toHaveCount(1);
    });

    async function startCheckout(page: Page) {
        const productName = await page.getByTestId("product-name").first().textContent();
        if (!productName) throw new Error("The test product has no name");
        await page.getByRole("button", { name: "Proceed to Checkout" }).click();
        await page.waitForURL(/^https:\/\/checkout\.stripe\.com\/.*cs_test_/, { timeout: 30_000 });
        await expect(page.getByText("Sandbox", { exact: true })).toBeVisible({ timeout: 30_000 });
        return productName;
    }

    async function expectRestoredBasket(page: Page, productName: string) {
        await expect(page).toHaveURL(/\/basket/);
        await expect(page.getByRole("status")).toContainText("items have been returned");
        await expect(page.getByTestId("product-name")).toHaveText(productName);
        await expect(page.getByTestId("quantity")).toHaveText("1");
    }

    test("Stripe Back cancels checkout and restores the basket", async ({ page }) => {
        const productName = await startCheckout(page);
        await page.getByRole("link", { name: /Back to/ }).click();
        await expectRestoredBasket(page, productName);
        await page.goto("/account");
        await expect(page.getByText("Payment status: Cancelled")).toBeVisible();
    });

    test("browser Back cancels checkout and restores the basket", async ({ page }) => {
        const productName = await startCheckout(page);
        await page.goBack({ waitUntil: "domcontentloaded" });
        await expectRestoredBasket(page, productName);
    });

    test("an unfinished checkout can be resumed and cancelled from another tab", async ({ page, context }) => {
        const productName = await startCheckout(page);
        const sessionPath = new URL(page.url()).pathname;
        const otherTab = await context.newPage();
        await otherTab.goto("/basket");
        const unfinished = otherTab.getByRole("region", { name: "Unfinished checkouts" });
        await expect(unfinished).toContainText(productName);
        await expect(unfinished).toContainText("Awaiting payment");
        await unfinished.getByRole("button", { name: "Resume payment" }).click();
        await otherTab.waitForURL(/^https:\/\/checkout\.stripe\.com\/.*cs_test_/, { timeout: 30_000 });
        expect(new URL(otherTab.url()).pathname).toBe(sessionPath);
        const cancelTab = await context.newPage();
        await cancelTab.goto("/basket");
        await cancelTab.getByRole("button", { name: "Cancel checkout and restore basket" }).click();
        await expectRestoredBasket(cancelTab, productName);
    });

    test("hiding an item cancels its unpaid checkout and restores only available items", async ({ page, browser, context }) => {
        const hiddenProductID = process.env.STRIPE_E2E_HIDDEN_PRODUCT_ID;
        const adminEmail = process.env.STRIPE_E2E_ADMIN_EMAIL;
        const adminPassword = process.env.STRIPE_E2E_ADMIN_PASSWORD;
        expect(hiddenProductID, "Set STRIPE_E2E_HIDDEN_PRODUCT_ID to a separate dedicated product").toMatch(/^[1-9]\d*$/);
        expect(hiddenProductID).not.toBe(productID);
        expect(adminEmail, "Set STRIPE_E2E_ADMIN_EMAIL").toBeTruthy();
        expect(adminPassword, "Set STRIPE_E2E_ADMIN_PASSWORD").toBeTruthy();
        if (!hiddenProductID || !adminEmail || !adminPassword) throw new Error("Missing Stripe E2E setup");

        const availableName = await page.getByTestId("product-name").textContent();
        await page.goto(`/products/${hiddenProductID}`);
        const hiddenName = await page.locator("main").getByRole("heading", { level: 1 }).textContent();
        if (!availableName || !hiddenName) throw new Error("A test product has no name");
        await page.getByTestId("add-to-basket-button").click();
        await page.goto("/basket");
        await expect(page.getByTestId("product")).toHaveCount(2);

        const adminContext = await browser.newContext({ baseURL: process.env.BASE_URL });
        const admin = await adminContext.newPage();
        let attemptedHide = false;
        try {
            const loginPage = await LoginPage.new(admin);
            await loginPage.login({ email: adminEmail, password: adminPassword });
            await admin.goto("/admin/products");
            const productBox = admin.getByRole("group", { name: `ProductID: ${hiddenProductID}`, exact: true });
            const stockBefore = await productBox.getByLabel("Quantity", { exact: true }).inputValue();
            await expect(productBox.getByRole("button", { name: "Delete product" })).toBeVisible();

            await startCheckout(page);
            attemptedHide = true;
            await productBox.getByRole("button", { name: "Delete product" }).click();
            await expect(productBox.getByRole("button", { name: "Add product" })).toBeVisible();
            await expect(productBox.getByLabel("Quantity", { exact: true })).toHaveValue(stockBefore);

            const hiddenPage = await context.newPage();
            const hiddenResponse = await hiddenPage.goto(`/products/${hiddenProductID}`);
            expect(hiddenResponse?.status()).toBe(404);
            await expect(hiddenPage.locator("main")).not.toContainText(hiddenName);
            await hiddenPage.close();

            await page.goBack({ waitUntil: "domcontentloaded" });
            await expect(page).toHaveURL(/\/basket/);
            await expect(page.getByRole("status")).toContainText("An item is no longer available.");
            await expect(page.getByTestId("product-name")).toHaveText(availableName);
            await expect(page.getByTestId("quantity")).toHaveText("1");
            await expect(page.getByTestId("product-name")).not.toContainText(hiddenName);

            const csrfToken = await page.locator('input[name="_csrf"]').first().inputValue();
            const forgedAdd = await page.evaluate(async ({ csrfToken, hiddenProductID }) => {
                const response = await fetch("/basket", {
                    method: "POST",
                    headers: { "Content-Type": "application/x-www-form-urlencoded" },
                    body: new URLSearchParams({ _csrf: csrfToken, productID: hiddenProductID, quantityMode: "absolute", quantity: "1" })
                });
                return response.status;
            }, { csrfToken, hiddenProductID });
            expect(forgedAdd).toBe(409);
            await page.goto("/account");
            await expect(page.getByText("Payment status: Cancelled")).toBeVisible();
        } finally {
            if (attemptedHide) {
                await admin.goto("/admin/products");
                const productBox = admin.getByRole("group", { name: `ProductID: ${hiddenProductID}`, exact: true });
                const restore = productBox.getByRole("button", { name: "Add product" });
                if (await restore.isVisible()) {
                    await restore.click();
                    await expect(productBox.getByRole("button", { name: "Delete product" })).toBeVisible();
                }
            }
            await adminContext.close();
        }
    });

    test("a test-card payment is confirmed by the webhook", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 1800 });
        await startCheckout(page);
        const form = page.frameLocator('iframe[title="Secure embedded form frame"]');
        await expect(form.getByText("Demo checkout - test cards only", { exact: false })).toBeVisible({ timeout: 30_000 });
        await form.getByLabel("Email").fill(`stripe-e2e-${randomUUID()}@example.test`);
        await form.getByRole("button", { name: "Card", exact: true }).click();
        await form.getByLabel("Card number").fill("4242424242424242");
        await form.getByLabel("Expiration").fill("1234");
        await form.getByLabel("Security code").fill("123");
        await form.getByLabel("Name on card").fill("Stripe Test");
        await form.getByRole("button", { name: "Pay", exact: true }).click();
        await page.waitForURL(/\/confirmation\?checkout=/, { timeout: 60_000 });
        await expect.poll(async () => {
            await page.reload();
            return page.getByRole("heading", { name: "Your order is confirmed" }).isVisible();
        }, { timeout: 60_000, intervals: [1_000, 2_000, 5_000] }).toBe(true);
        await page.goto("/account");
        await expect(page.getByText("Payment status: Paid")).toBeVisible();
    });
});
