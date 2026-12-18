import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import {
  ImageKit,
  mockRazorpay,
  startTestApi,
  stopTestApi,
} from "../../backend/test-support/testApi.js";
import userModel from "../../backend/src/model/user.model.js";

let browser, vite, origin;
const failures = [];
const password = "Test-password-123";
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);

before(async () => {
  process.env.VITE_API_URL = await startTestApi();
  vite = await createServer({
    server: { host: "127.0.0.1", port: 0, open: false },
  });
  await vite.listen();
  origin = "http://127.0.0.1:" + vite.httpServer.address().port;
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
    headless: true,
  });
});

after(async () => {
  await browser?.close();
  await vite?.close();
  await stopTestApi();
});

async function newPage(width = 1280) {
  const page = await browser.newPage({
    baseURL: origin,
    viewport: { width, height: 900 },
  });
  page.setDefaultNavigationTimeout(60000);
  page.setDefaultTimeout(25000);
  page.on("pageerror", (error) => failures.push(error.message));
  await page.route("https://**/*", (route) => route.abort());
  return page;
}
async function fitsScreen(page) {
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    "Page overflows horizontally at " + page.url(),
  );
}
async function register(page, email) {
  await page.goto("/register");
  await page.locator("#name").fill("Test Member");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.locator("#confirmPassword").fill(password);
  await page.locator("button[type=submit]").click();
  await page.waitForURL(origin + "/");
}

async function login(page, email) {
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.locator("button[type=submit]").click();
  await page.waitForURL(origin + "/shop");
  await page.getByLabel("Profile").waitFor();
}

async function seller(email) {
  const page = await newPage();
  await register(page, email);
  await userModel.updateOne({ email }, { role: "seller" });
  await login(page, email);
  return page;
}

test("Mobile guest, registration errors, login, session restoration, protected routes and logout", async () => {
  const page = await newPage(375);
  await page.goto("/shop");
  await page.getByText("No products yet").waitFor();
  await fitsScreen(page);
  await page.goto("/shop/new");
  await page.locator("#email").waitFor();
  await register(page, "buyer@example.com");
  await page.locator("#email").fill("buyer@example.com");
  await page.locator("#password").fill("incorrect-password");
  await page.locator("button[type=submit]").click();
  await page.getByText("Invalid email or password").waitFor();
  await login(page, "buyer@example.com");
  await checkAdminDenied(page);
  await page.reload();
  await page.getByLabel("Profile").waitFor();
  assert.equal(await page.getByText("Add product").count(), 0);
  await page.goto("/shop/new");
  await page.waitForURL(origin + "/shop");
  await page.getByLabel("Profile").click();
  await page.getByText("buyer@example.com").waitFor();
  await fitsScreen(page);
  await page.route(
    "**/api/auth/logout",
    (route) => route.fulfill({ status: 500, json: { success: false } }),
    { times: 1 },
  );
  await page.getByRole("button", { name: "Log out" }).click();
  await page.getByText("Could not log out. Please try again.").waitFor();
  await page.getByRole("button", { name: "Log out" }).click();
  await page.locator("#email").waitFor();
  await page.reload();
  await page.locator("#email").waitFor();
  await page.goto("/register");
  await page.locator("#name").fill("Test");
  await page.locator("#email").fill("buyer@example.com");
  await page.locator("#password").fill(password);
  await page.locator("#confirmPassword").fill("mismatch");
  await page.locator("button[type=submit]").click();
  await page.getByText("Passwords do not match").waitFor();
  await page.locator("#confirmPassword").fill(password);
  await page.locator("button[type=submit]").click();
  await page.getByText("Email already registered").waitFor();
  await page.close();
  assert.deepEqual(failures, []);
});

test("Seller creates, edits and deletes, visitors can browse and other sellers cannot edit", async (t) => {
  const upload = t.mock.method(
    ImageKit.Files.prototype,
    "upload",
    async () => ({
      url: "data:image/png;base64," + png.toString("base64"),
      fileId: "test",
    }),
  );
  const owner = await seller("owner@example.com");
  await checkAdminDenied(owner);
  await owner.setViewportSize({ width: 375, height: 860 });
  await owner.getByRole("link", { name: "Add product" }).click();
  await owner.locator("#title").fill("Linen Shirt");
  await fitsScreen(owner);
  await owner.setViewportSize({ width: 1280, height: 900 });
  await owner
    .locator("#description")
    .fill("Woven linen shirt in natural ivory.");
  await owner.locator("#amount").fill("1200");
  await owner.getByRole("button", { name: "Create product" }).click();
  await owner.getByText("Enter stock for at least one size.").waitFor();
  await owner.locator("#M").fill("4");
  await owner.locator("#L").fill("0");
  await owner
    .locator("#images")
    .setInputFiles({ name: "linen.png", mimeType: "image/png", buffer: png });
  await owner.getByRole("button", { name: "Create product" }).click();
  await owner.getByText("4 in stock").waitFor();
  assert.equal(upload.mock.callCount(), 1);
  const url = owner.url();
  await owner.getByRole("link", { name: "Edit product" }).click();
  assert.equal(await owner.locator("#M").inputValue(), "4");
  await owner.locator("#title").fill("Ivory Linen Shirt");
  await owner.locator("#M").fill("7");
  await owner.locator("#currency").selectOption("USD");
  await owner.locator("#amount").fill("45.50");
  // Exercise access-token recovery on a write. The retry must reach the real API.
  let refreshed = false;
  owner.on("response", (response) => {
    if (response.url().endsWith("/auth/refresh-token") && response.ok())
      refreshed = true;
  });
  await owner.route(
    "**/api/products/*",
    (route) => route.fulfill({ status: 401, json: { success: false } }),
    { times: 1 },
  );
  await owner.getByRole("button", { name: "Save changes" }).click();
  await owner.getByText("7 in stock").waitFor();
  assert.equal(refreshed, true);
  assert.equal(upload.mock.callCount(), 1);

  const guest = await newPage(360);
  await guest.goto("/shop");
  await guest.getByRole("searchbox").fill("not in stock");
  await guest.getByText("No matching products").waitFor();
  await guest.getByText("Clear search").click();
  await guest.getByText("Ivory Linen Shirt").click();
  await guest.getByText("$45.50").waitFor();
  await guest.getByText("Sold out").waitFor();
  await fitsScreen(guest);
  assert.equal(await guest.getByText("Edit product").count(), 0);

  const other = await seller("second@example.com");
  await other.goto(url + "/edit");
  await other.waitForURL(url);
  await other.getByText("Ivory Linen Shirt").waitFor();
  assert.equal(await other.getByText("Edit product").count(), 0);
  assert.equal(await other.getByText("Delete").count(), 0);

  await owner.getByRole("button", { name: "Delete", exact: true }).click();
  await owner.getByRole("button", { name: "Cancel" }).click();
  await owner.getByRole("button", { name: "Delete", exact: true }).click();
  await owner.getByRole("button", { name: "Delete product" }).click();
  await owner.getByText("No products yet").waitFor();
  await owner.getByRole("link", { name: "Add product" }).click();
  await owner.locator("#title").fill("Woven Wrap");
  await owner
    .locator("#description")
    .fill("A handwoven wrap in charcoal grey.");
  await owner.locator("#amount").fill("850");
  await owner.locator("#S").fill("5");
  await owner.getByRole("button", { name: "Create product" }).click();
  await owner.getByText("5 in stock").waitFor();
  assert.equal(upload.mock.callCount(), 1);
  await guest.reload();
  await guest.getByText("Product not found.").waitFor();
  assert.deepEqual(failures, []);
});

async function checkAdminDenied(page) {
  assert.equal(
    await page.getByRole("link", { name: "Admin Panel" }).count(),
    0,
  );
  await page.goto("/admin");
  await page.waitForURL(origin + "/shop");
  await page.getByLabel("Profile").waitFor();
}

test("Admin signs in, publishes a product and sees it in the panel and public shop", async () => {
  const page = await newPage(375);
  await page.goto("/admin");
  await page.locator("#email").waitFor();
  const email = "admin@example.com";
  await register(page, email);
  await userModel.updateOne({ email }, { role: "admin" });
  await login(page, email);
  const panel = page.getByRole("link", { name: "Admin Panel" });
  await panel.click();
  await page.getByText("Your collection is empty.").waitFor();
  await fitsScreen(page);
  await page.getByRole("link", { name: "Add product" }).click();
  await page.locator("#title").fill("Indigo Jacket");
  await page
    .locator("#description")
    .fill("A soft indigo cotton jacket for autumn.");
  await page.locator("#amount").fill("2300");
  await page.locator("#S").fill("4");
  await page.locator("#M").fill("6");
  await page.getByRole("button", { name: "Create product" }).click();
  await page.getByRole("heading", { name: "Indigo Jacket" }).waitFor();
  await page.getByRole("link", { name: "Edit product" }).waitFor();
  await panel.click();
  await page.reload();
  await page.getByText("10 in stock").waitFor();
  await page.getByText("Indigo Jacket").waitFor();
  await fitsScreen(page);
  const guest = await newPage();
  await guest.goto("/shop");
  await guest.getByText("Indigo Jacket").waitFor();
  assert.equal(
    await guest.getByRole("link", { name: "Admin Panel" }).count(),
    0,
  );
  assert.deepEqual(failures, []);
});

test("Mobile cart persists changes, retains dismissed checkout and clears after verification", async (t) => {
  const { orders, callback } = mockRazorpay(t);
  const page = await newPage(375);
  await page.goto("/cart");
  await page.locator("#email").waitFor();
  const email = "shopper@example.com";
  await register(page, email);
  await login(page, email);
  const { default: productModel } =
    await import("../../backend/src/model/product.model.js");
  const product = await productModel.create({
    title: "Cotton tunic",
    description: "A light tunic in woven cotton.",
    price: { amount: 599, currency: "INR" },
    sizes: [
      { size: "S", stock: 1 },
      { size: "M", stock: 3 },
    ],
    sellerID: new userModel()._id,
    published: true,
  });
  await page.goto("/shop/" + product.id);
  await page.getByLabel("Choose size").selectOption("M");
  await page.getByRole("button", { name: "Add to cart" }).click();
  await page.getByText("Size M").waitFor();
  await page.getByLabel("Increase quantity").click();
  await page.getByText("2", { exact: true }).waitFor();
  await page.reload();
  await page.getByText("2", { exact: true }).waitFor();
  await fitsScreen(page);
  await page.getByLabel("Decrease quantity").click();
  await page.getByText("1", { exact: true }).waitFor();
  await page.getByLabel("Remove item").click();
  await page.getByText("Your cart is empty.").waitFor();
  await page.goto("/shop/" + product.id);
  await page.getByRole("button", { name: "Add to cart" }).click();
  await page.getByText("Size S").waitFor();
  assert.equal(await page.getByLabel("Increase quantity").isDisabled(), true);
  await page.route("https://checkout.razorpay.com/v1/checkout.js", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `window.Razorpay = class {
     constructor(options){this.options=options;}
     open(){
       const options=this.options;
       if(options.key!=="rzp_test_local" || options.amount!==59900 || options.currency!=="INR") throw Error("Wrong test order");
       if(options.order_id==="order_demo1") options.modal.ondismiss();
       else options.handler(${JSON.stringify(callback("order_demo2"))});
     }
   }`,
    }),
  );
  const checkout = page.getByRole("button", { name: "Test checkout" });
  await checkout.click();
  await checkout.click();
  await page.getByText("Test checkout complete").waitFor();
  assert.equal(orders.length, 2);
  await page.reload();
  await page.getByText("Your cart is empty.").waitFor();
  assert.deepEqual(failures, []);
});
