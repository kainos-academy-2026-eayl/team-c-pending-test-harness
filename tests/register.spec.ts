import test, { expect } from "@playwright/test";
import RegisterPage from "../pages/RegisterPage";

test("Registration directs the user to sign in without creating a session", async ({ page }) => {
    const email = `john.doe.${Date.now()}@example.com`;

    const registerPage = await RegisterPage.new(page);
    await registerPage.register({
        email,
        password: "Password123!",
        firstName: "John",
        lastName: "Doe"
    });

    await expect(page).toHaveURL(/\/login\?registration=submitted/);
    await expect(page.getByRole("status")).toContainText("If registration can be completed");
    await expect(page.getByTestId("profile-button")).not.toBeVisible();

    const duplicate = await RegisterPage.new(page);
    await duplicate.register({
        email,
        password: "Different123!",
        firstName: "Jane",
        lastName: "Doe"
    });
    await expect(page).toHaveURL(/\/login\?registration=submitted/);
    await expect(page.getByRole("status")).toContainText("If registration can be completed");
    await expect(page.getByTestId("profile-button")).not.toBeVisible();

});
