import test, { expect } from "@playwright/test";
import LoginPage from "../pages/LoginPage";
import ProductPage from "../pages/ProductPage";
import AccountPage from "../pages/AccountPage";
import RegisterPage from "../pages/RegisterPage";

test("After login the authenticated version of the main page is displayed", async ({ page }) => {
    const email = `john.doe.${Date.now()}@example.com`;

    const registerPage = await RegisterPage.new(page);
    await registerPage.register({
        email,
        password: "password123",
        firstName: "John",
        lastName: "Doe"
    });

    const loginPage = await LoginPage.new(page);
    await loginPage.login({
        email,
        password: "password123"
    });

    const productPage = await ProductPage.new(page);
    await expect(productPage.header.profileButton).toBeVisible();
});

test("Login brute force", async ({ page }) => {
    const registerPage = await RegisterPage.new(page);
    const email = `john.doe.${Date.now()}@example.com`;
    await registerPage.register({
        email,
        password: "password123",
        firstName: "John",
        lastName: "Doe"
    });
    const accountPage = await AccountPage.new(page);
    await accountPage.logout();

    const passwordsToTry = ["password", "password1", "secret", "password9", "wrong", "passw", "secretpassword", "password", "password1", "secret", "password9", "wrong", "passw", "secretpassword", "password123"];
    for (const password of passwordsToTry) {
        const loginPage = await LoginPage.new(page);
        await loginPage.login({
            email,
            password
        });
        if (password === "password123") {
            await expect(page).not.toHaveURL("/");
        }
    }
});
