import { before, after, test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import userModel from "../src/model/user.model.js";
import productModel from "../src/model/product.model.js";
import {
  ImageKit,
  mockRazorpay,
  startTestApi,
  stopTestApi,
} from "../test-support/testApi.js";

let baseURL;
before(async () => {
  baseURL = await startTestApi();
  await request("POST", "/auth/register", { body: account });
});
after(stopTestApi);
async function request(
  method,
  path,
  { body, token, cookie, authorization } = {},
) {
  const headers = {};
  if (token) headers.Authorization = "Bearer " + token;
  if (authorization) headers.Authorization = authorization;
  if (cookie) headers.Cookie = cookie;
  if (body !== undefined && !(body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
    if (typeof body !== "string") body = JSON.stringify(body);
  }
  const response = await fetch(baseURL + path, { method, headers, body });
  const json = await response.json();
  assert.equal(json.success, response.ok, method + " " + path);
  const setCookie = response.headers.get("set-cookie");
  return {
    status: response.status,
    ...json,
    setCookie,
    cookie: setCookie?.split(";")[0],
  };
}

const account = {
  name: "Test Buyer",
  email: "buyer@example.com",
  password: "  Password123 ",
  confirmPassword: "  Password123 ",
};
async function login(email) {
  const result = await request("POST", "/auth/login", {
    body: { email, password: account.password },
  });
  assert.equal(result.status, 200);
  return result;
}

test("POST /auth/register validates fields, hashes passwords and rejects duplicate emails", async () => {
  const account = {
    name: "New user",
    email: "new@example.com",
    password: "Password123",
    confirmPassword: "Password123",
  };
  const invalid = await request("POST", "/auth/register", {
    body: { ...account, confirmPassword: "wrong" },
  });
  assert.equal(invalid.status, 400);
  assert.equal(invalid.errors[0].field, "confirmPassword");
  const result = await request("POST", "/auth/register", {
    body: { ...account, role: "seller" },
  });
  assert.equal(result.status, 201);
  assert.equal(result.setCookie, null);
  assert.deepEqual(Object.keys(result.data), ["user"]);
  const user = await userModel.findOne({ email: account.email });
  assert.equal(await bcrypt.compare(account.password, user.passwordHash), true);
  assert.deepEqual(result.data.user, {
    id: user.id,
    name: account.name,
    email: account.email,
    role: "user",
  });
  assert.equal(
    (await request("POST", "/auth/register", { body: account })).status,
    409,
  );
});

test("POST /auth/login and GET /auth/me require valid credentials and Bearer tokens", async () => {
  const wrong = await request("POST", "/auth/login", {
    body: { ...account, password: "wrong-password" },
  });
  const unknown = await request("POST", "/auth/login", {
    body: { ...account, email: "missing@example.com" },
  });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.message, unknown.message);
  const session = await login(account.email);
  assert.match(session.setCookie, /HttpOnly/i);
  assert.match(session.setCookie, /SameSite=Lax/i);
  const token = session.data.accessToken;
  const expired = jwt.sign(
    { userId: session.data.user.id },
    process.env.ACCESS_TOKEN_SECRET,
    { expiresIn: -1 },
  );
  assert.equal(
    (await request("GET", "/auth/me", { token: expired })).status,
    401,
  );
  assert.equal(jwt.decode(token).exp - jwt.decode(token).iat, 900);
  assert.equal((await request("GET", "/auth/me")).status, 401);
  assert.equal(
    (await request("GET", "/auth/me", { authorization: "Basic " + token }))
      .status,
    401,
  );
  assert.equal(
    (await request("GET", "/auth/me", { token: "bad" })).status,
    401,
  );
  const me = await request("GET", "/auth/me", { token });
  assert.equal(me.status, 200);
  assert.deepEqual(me.data.user, session.data.user);
});

test("POST /auth/refresh-token rotates exactly once and POST /auth/logout revokes the session", async () => {
  const { cookie, data } = await login(account.email);
  const refresh = (cookie) =>
    request("POST", "/auth/refresh-token", { cookie });
  const expired = jwt.sign(
    { userId: data.user.id },
    process.env.REFRESH_TOKEN_SECRET,
    { expiresIn: -1 },
  );
  assert.equal((await refresh("refreshToken=" + expired)).status, 401);
  assert.equal((await refresh()).status, 401);
  assert.equal((await refresh("refreshToken=bad")).status, 401);
  const attempts = await Promise.all([refresh(cookie), refresh(cookie)]);
  assert.deepEqual(attempts.map((r) => r.status).sort(), [200, 401]);
  const next = attempts.find((r) => r.status === 200);
  assert.notEqual(next.cookie, cookie);
  assert.equal((await refresh(cookie)).status, 401);
  const current = await refresh(next.cookie);
  assert.equal(current.status, 200);
  assert.equal(
    (await request("POST", "/auth/logout", { cookie: current.cookie })).status,
    401,
  );
  const logout = await request("POST", "/auth/logout", {
    cookie: current.cookie,
    token: current.data.accessToken,
  });
  assert.equal(logout.status, 200);
  assert.match(logout.setCookie, /refreshToken=;/);
  assert.equal((await refresh(current.cookie)).status, 401);
});

test("Operator command promotes an existing account to seller", async () => {
  const email = "promoted@example.com";
  await request("POST", "/auth/register", { body: { ...account, email } });
  await promisify(execFile)(
    process.execPath,
    ["src/scripts/promoteRole.js", "seller", email],
    { windowsHide: true },
  );
  assert.equal((await login(email)).data.user.role, "seller");
});

async function seller(email) {
  await request("POST", "/auth/register", { body: { ...account, email } });
  await userModel.updateOne({ email }, { role: "seller" });
  return (await login(email)).data.accessToken;
}
const product = {
  title: "Blue Shirt",
  description: "A cotton shirt with blue buttons",
  price: { amount: 499, currency: "INR" },
  sizes: [{ size: "M", stock: 3 }],
};

test("POST /products, public GET list and details, owner-only PUT and DELETE", async () => {
  const token = await seller("owner@example.com");
  const other = await seller("other@example.com");
  const buyer = (await login(account.email)).data.accessToken;
  const create = (token) =>
    request("POST", "/products", { body: product, token });
  assert.equal((await create()).status, 401);
  assert.equal((await create(buyer)).status, 403);
  const created = await create(token);
  assert.equal(created.status, 201);
  const item = created.data.product;
  assert.equal(item.sellerID, jwt.decode(token).userId);
  const path = "/products/" + item._id;
  assert.deepEqual((await request("GET", "/products")).data.products, [item]);
  assert.deepEqual((await request("GET", path)).data.product, item);
  for (const method of ["PUT", "DELETE"]) {
    const body = method === "PUT" ? { title: "Changed title" } : undefined;
    for (const [actor, status] of [
      [undefined, 401],
      [buyer, 403],
      [other, 404],
    ]) {
      assert.equal(
        (await request(method, path, { body, token: actor })).status,
        status,
      );
    }
  }
  assert.deepEqual((await request("GET", path)).data.product, item);
  const updated = await request("PUT", path, {
    token,
    body: { title: "New title" },
  });
  assert.equal(updated.status, 200);
  assert.deepEqual(updated.data.product, { ...item, title: "New title" });
  assert.equal((await request("DELETE", path, { token })).status, 200);
  assert.equal((await request("GET", path)).status, 404);
  assert.equal((await request("DELETE", path, { token })).status, 404);
});

test("Product validation rejects malformed requests and accepts multipart fields", async () => {
  const token = await seller("validation@example.com");
  for (const method of ["GET", "PUT", "DELETE"]) {
    const invalid = await request(method, "/products/invalid", { token });
    assert.equal(invalid.status, 400);
    assert.equal(invalid.errors[0].field, "id");
  }
  for (const body of [
    "{",
    {},
    { ...product, price: { amount: -1, currency: "INR" } },
    { ...product, sizes: [] },
    { ...product, sizes: [{ size: "S", stock: 1.2 }] },
    { ...product, sizes: [...product.sizes, ...product.sizes] },
  ]) {
    const invalid = await request("POST", "/products", { body, token });
    assert.equal(invalid.status, 400);
    assert.ok(invalid.errors[0].message);
  }
  const body = new FormData();
  for (const [key, value] of Object.entries(product))
    body.set(key, typeof value === "string" ? value : JSON.stringify(value));
  const created = await request("POST", "/products", { body, token });
  assert.equal(created.status, 201);
  const path = "/products/" + created.data.product._id;
  for (const update of [
    {},
    { sellerID: jwt.decode(token).userId },
    { price: { amount: 0 } },
    { sizes: [null] },
  ]) {
    assert.equal(
      (await request("PUT", path, { body: update, token })).status,
      400,
    );
  }
  body.set("price", "{");
  assert.equal(
    (await request("POST", "/products", { body, token })).status,
    400,
  );
  await productModel.updateOne(
    { _id: created.data.product._id },
    { published: false },
  );
  assert.equal((await request("GET", path)).status, 404);
  assert.deepEqual((await request("GET", "/products")).data.products, []);
  await userModel.updateOne(
    { email: "validation@example.com" },
    { role: "user" },
  );
  assert.equal((await request("DELETE", path, { token })).status, 403);
});
test("Multipart images validate type and size, preserve images on edits and roll back failed uploads", async (t) => {
  const token = await seller("photos@example.com");
  const body = new FormData();
  for (const [key, value] of Object.entries(product))
    body.set(key, typeof value === "string" ? value : JSON.stringify(value));
  const create = () => request("POST", "/products", { body, token });
  const png = new Blob([Buffer.from("89504e470d0a1a0a", "hex")], {
    type: "image/png",
  });
  body.set("images", new Blob(["wrong"], { type: "image/png" }), "invalid.png");
  assert.equal((await create()).status, 400);
  body.set(
    "images",
    new Blob([Buffer.alloc(1024 * 1024 + 1)], { type: "image/png" }),
    "large.png",
  );
  assert.equal((await create()).status, 400);
  const image = { url: "https://example.invalid/photo.png", fileId: "test-id" };
  const upload = t.mock.method(
    ImageKit.Files.prototype,
    "upload",
    async () => image,
  );
  const remove = t.mock.method(
    ImageKit.Files.prototype,
    "delete",
    async () => {},
  );
  body.set("images", png, "photo.png");
  const result = await create();
  assert.equal(result.status, 201);
  const path = "/products/" + result.data.product._id;
  const edit = await request("PUT", path, {
    token,
    body: { description: "Edited long description" },
  });
  assert.deepEqual(edit.data.product.images, [image.url]);
  body.append("images", png, "second.png");
  upload.mock.mockImplementation(async ({ fileName }) => {
    if (fileName === "second.png") throw new Error("Simulated failure");
    return { ...image, fileId: "new-upload" };
  });
  const log = t.mock.method(console, "error", () => {});
  assert.equal((await create()).status, 500);
  assert.equal(log.mock.callCount(), 1);
  assert.equal(remove.mock.callCount(), 1);
  assert.deepEqual(remove.mock.calls[0].arguments, ["new-upload"]);
  assert.equal(
    await productModel.countDocuments({ sellerID: jwt.decode(token).userId }),
    1,
  );
});

test("Only an operator can promote an admin, who can publish and manage their own products", async () => {
  const email = "admin@example.com";
  const registered = await request("POST", "/auth/register", {
    body: { ...account, email, role: "admin" },
  });
  assert.equal(registered.data.user.role, "user");
  await promisify(execFile)(
    process.execPath,
    ["src/scripts/promoteRole.js", "admin", email],
    { windowsHide: true },
  );
  const session = await login(email);
  assert.equal(session.data.user.role, "admin");
  const token = session.data.accessToken;
  const created = await request("POST", "/products", { body: product, token });
  assert.equal(created.status, 201);
  assert.equal(created.data.product.sellerID, session.data.user.id);
  const path = "/products/" + created.data.product._id;
  assert.equal(
    (await request("PUT", path, { token, body: { title: "Admin shirt" } }))
      .status,
    200,
  );
  assert.equal((await request("DELETE", path, { token })).status, 200);
  const other = await seller("independent@example.com");
  const listing = await request("POST", "/products", {
    body: product,
    token: other,
  });
  const otherPath = "/products/" + listing.data.product._id;
  assert.equal(
    (await request("PUT", otherPath, { token, body: { title: "Not mine" } }))
      .status,
    404,
  );
  assert.equal((await request("DELETE", otherPath, { token })).status, 404);
  await userModel.updateOne({ email }, { role: "user" });
  assert.equal(
    (await request("POST", "/products", { body: product, token })).status,
    403,
  );
});

test("Cart isolation, stock limits, server pricing, stale orders and Razorpay verification", async (t) => {
  const { orders, payment, callback } = mockRazorpay(t);
  const owner = await seller("cart-seller@example.com");
  const token = (await login(account.email)).data.accessToken;
  const listing = await request("POST", "/products", {
    token: owner,
    body: product,
  });
  const productId = listing.data.product._id;
  const cart = (method, path = "", body) =>
    request(method, "/cart" + path, { token, body });
  const add = (quantity, size = "M") =>
    cart("POST", "", { productId, quantity, size });
  const checkout = () =>
    cart("POST", "/checkout", { amount: 1, currency: "USD" });
  const verify = (body) => cart("POST", "/checkout/verify", body);
  assert.equal((await request("GET", "/cart")).status, 401);
  assert.equal((await checkout()).status, 409);
  assert.equal((await add(0)).status, 400);
  assert.equal((await add(1, "XL")).status, 409);
  const first = await add(1);
  assert.equal(first.status, 200);
  const itemPath = "/" + first.data.cart.items[0].id;
  assert.equal((await add(1)).data.cart.items.length, 1);
  assert.equal((await add(2)).status, 409);
  assert.equal((await cart("PATCH", itemPath, { quantity: 4 })).status, 409);
  assert.equal(
    (await request("DELETE", "/cart" + itemPath, { token: owner })).status,
    404,
  );
  assert.equal(
    (await request("GET", "/cart", { token: owner })).data.cart.items.length,
    0,
  );
  const stale = await checkout();
  assert.equal(stale.status, 201);
  assert.equal(orders[0].amount, 99800);
  assert.equal(orders[0].currency, "INR");
  assert.equal((await cart("PATCH", itemPath, { quantity: 1 })).status, 200);
  assert.equal((await verify(callback(stale.data.orderId))).status, 409);
  const { config } = await import("../src/config/env.js");
  const original = config.RAZORPAY_KEY_ID;
  try {
    config.RAZORPAY_KEY_ID = "rzp_live_invalid";
    assert.equal((await checkout()).status, 503);
  } finally {
    config.RAZORPAY_KEY_ID = original;
  }
  const order = await checkout();
  const body = callback(order.data.orderId);
  assert.equal(
    (await request("POST", "/cart/checkout/verify", { token: owner, body }))
      .status,
    409,
  );
  assert.equal(
    (await verify({ ...body, razorpay_signature: "a".repeat(64) })).status,
    400,
  );
  payment.status = "authorized";
  assert.equal((await verify(body)).status, 409);
  payment.status = "captured";
  payment.amount = 10;
  assert.equal((await verify(body)).status, 409);
  assert.equal((await cart("GET")).data.cart.amount, 49900);
  payment.amount = 49900;
  assert.equal((await verify(body)).status, 200);
  assert.equal((await verify(body)).status, 200);
  assert.equal((await cart("GET")).data.cart.items.length, 0);
  const next = await add(1);
  assert.equal((await verify(body)).status, 409);
  await productModel.findByIdAndDelete(productId);
  assert.equal((await checkout()).status, 409);
  assert.equal(
    (await cart("DELETE", "/" + next.data.cart.items[0].id)).data.cart.items
      .length,
    0,
  );
});
