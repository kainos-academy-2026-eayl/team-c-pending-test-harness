import test, { expect } from "@playwright/test";
import LoginPage from "../pages/LoginPage";
import RegisterPage from "../pages/RegisterPage";

test("Pressing Enter in the password field logs in", async ({ page }) => {
    const email = `john.doe.${Date.now()}@example.com`;

    const registerPage = await RegisterPage.new(page);
    await registerPage.register({
        email,
        password: "Password123!",
        firstName: "John",
        lastName: "Doe"
    });

    await page.goto("/login");
    await page.getByTestId("email").fill(email);
    await page.getByTestId("password").fill("Password123!");
    await page.getByTestId("password").press("Enter");
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByTestId("profile-button")).toBeVisible();
});

test("Login brute force", async ({ page }) => {
    const registerPage = await RegisterPage.new(page);
    const email = `john.doe.${Date.now()}@example.com`;
    await registerPage.register({
        email,
        password: "Password123!",
        firstName: "John",
        lastName: "Doe"
    });
    const passwordsToTry = ["password", "password1", "secret", "password9", "wrong", "passw", "secretpassword", "password", "password1", "secret", "password9", "wrong", "passw", "secretpassword", "Password123!"];
    for (const password of passwordsToTry) {
        const loginPage = await LoginPage.new(page);
        await loginPage.login({
            email,
            password
        });
        if (password === "Password123!") {
            await expect(page).toHaveURL(/\/login\?error=/);
            await expect(page.getByText(/account has been locked/)).toBeVisible();
        }
    }
});
