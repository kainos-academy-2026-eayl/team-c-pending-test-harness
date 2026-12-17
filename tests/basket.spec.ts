import test, { expect } from "@playwright/test";
import RegisterPage from "../pages/RegisterPage";
import ProductsPage from "../pages/ProductsPage";
import BasketPage from "../pages/BasketPage";
import LoginPage from "../pages/LoginPage";

test("Add item to basket", async ({ page }) => {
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
    const productPage = await ProductsPage.new(page);

    const name = await productPage.products[0].name();
    await productPage.products[0].addToBasket();

    const basketPage = await BasketPage.new(page);

    expect(await basketPage.products[0].name()).toBe(name);
});

test("Basket quantity controls work", async ({ page }) => {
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
    const productPage = await ProductsPage.new(page);

    const name = await productPage.products[0].name();
    await productPage.products[0].addToBasket();

    const basketPage = await BasketPage.new(page);

    expect(await basketPage.products[0].name()).toBe(name);

    await basketPage.products[0].increaseQuantity();
    expect(await basketPage.products[0].quantity()).toBe(2);

    await basketPage.products[0].decreaseQuantity();
    expect(await basketPage.products[0].quantity()).toBe(1);
});
