import { randomUUID } from "node:crypto";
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
let directory, database, server;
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
  });
  const { default: app } = await import("../src/app/app.js");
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
