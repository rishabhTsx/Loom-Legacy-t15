import { randomUUID, createHmac } from "node:crypto";
import { globSync } from "node:fs";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import mongoose from "mongoose";
import ImageKit from "@imagekit/nodejs";
import userModel from "../src/model/user.model.js";

export { ImageKit };
let directory, database, server, razorpay;
const host = "127.0.0.1";

// Start an isolated mongod. Never connect to the project's configured database.
export async function startTestApi() {
  directory = await mkdtemp(join(tmpdir(), "loom-test-"));
  const probe = createServer().listen(0, host);
  await once(probe, "listening");
  const port = probe.address().port;
  await new Promise((resolve) => probe.close(resolve));
  const windowsMongo =
    process.platform === "win32" &&
    globSync("MongoDB/Server/*/bin/mongod.exe", {
      cwd: process.env.ProgramFiles,
    }).at(-1);
  database = spawn(
    process.env.MONGOD_PATH ||
      (windowsMongo && join(process.env.ProgramFiles, windowsMongo)) ||
      "mongod",
    ["--dbpath", directory, "--port", String(port), "--bind_ip", host],
    { windowsHide: true, stdio: ["ignore", "pipe", "inherit"] },
  );
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(new Error("MongoDB startup timed out")),
      30000,
    );
    database.once("error", reject);
    database.once("exit", (code) =>
      reject(new Error("mongod exited with code " + code)),
    );
    database.stdout.on("data", (chunk) => {
      if (chunk.toString().includes("Waiting for connections")) {
        clearTimeout(timeout);
        resolve();
      }
    });
    timeout.unref();
  });

  Object.assign(process.env, {
    MONGODB_URI: `mongodb://${host}:${port}/loom_test`,
    ACCESS_TOKEN_SECRET: randomUUID(),
    REFRESH_TOKEN_SECRET: randomUUID(),
    ACCESS_TOKEN_EXPIRES_IN: "15m",
    REFRESH_TOKEN_EXPIRES_IN: "7d",
    NODE_ENV: "test",
    IMAGEKIT_PVT_URL: "test-only",
    RAZORPAY_KEY_ID: "rzp_test_local",
    RAZORPAY_KEY_SECRET: randomUUID(),
  });
  const { default: app } = await import("../src/app/app.js");
  const { getTestRazorpay } =
    await import("../src/services/razorpay.service.js");
  razorpay = getTestRazorpay();
  const { connectDB } = await import("../src/config/db.config.js");
  await connectDB();
  await userModel.init();
  server = app.listen(0, host);
  await once(server, "listening");
  return `http://${host}:${server.address().port}/api`;
}

export async function stopTestApi() {
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
  if (database?.pid && database.exitCode === null) {
    const exited = once(database, "exit");
    database.kill();
    await exited;
  }
  if (directory)
    await rm(directory, { recursive: true, force: true, maxRetries: 5 });
}

// Run the SDK's orders and payments code, replacing only the network transport.
export function mockRazorpay(t) {
  const defaults = razorpay.api.rq.defaults;
  const originalAdapter = defaults.adapter;
  t.after(() => {
    defaults.adapter = originalAdapter;
  });
  const orders = [];
  const payment = { id: "pay_demo1", status: "captured" };
  defaults.adapter = async ({ url, method, data }) => {
    if (url === "/v1/orders" && method === "post") {
      const order = {
        ...JSON.parse(data),
        id: "order_demo" + (orders.length + 1),
      };
      orders.push(order);
      Object.assign(payment, {
        amount: order.amount,
        currency: order.currency,
        order_id: order.id,
      });
      return { status: 200, data: order };
    }
    if (url === "/v1/payments/" + payment.id && method === "get")
      return { status: 200, data: payment };
    throw new Error("Unexpected Razorpay API request");
  };
  function callback(orderId) {
    return {
      razorpay_payment_id: payment.id,
      razorpay_order_id: orderId,
      razorpay_signature: createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
        .update(orderId + "|" + payment.id)
        .digest("hex"),
    };
  }
  return { orders, payment, callback };
}
