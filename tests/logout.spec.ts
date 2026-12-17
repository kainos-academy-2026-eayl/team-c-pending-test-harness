import test, { expect } from "@playwright/test";
import RegisterPage from "../pages/RegisterPage";
import AccountPage from "../pages/AccountPage";
import ProductsPage from "../pages/ProductsPage";
import LoginPage from "../pages/LoginPage";

test("After logout the unauthenticated version of the main page is displayed", async ({ page }) => {
    const email = `john.doe.${Date.now()}@example.com`;

    const registerPage = await RegisterPage.new(page);
    await registerPage.register({
        email,
        password: "Password123!",
        firstName: "John",
        lastName: "Doe"
    });

    const loginPage = await LoginPage.new(page);
    await loginPage.login({ email, password: "Password123!" });
    const accountPage = await AccountPage.new(page);
    await accountPage.logout();

    const productPage = await ProductsPage.new(page);
    await expect(productPage.header.profileButton).not.toBeVisible();
});
