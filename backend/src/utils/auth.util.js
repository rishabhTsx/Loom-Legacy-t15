import { createHash, randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import { config } from "../config/env.js";

export function createAccessToken(user) {
  return jwt.sign(
    { userId: user.id, role: user.role },
    config.ACCESS_TOKEN_SECRET,
    {
      expiresIn: config.ACCESS_TOKEN_EXPIRES_IN,
      jwtid: randomUUID(),
    },
  );
}

export function readAccessToken(token) {
  return jwt.verify(token, config.ACCESS_TOKEN_SECRET, {
    algorithms: ["HS256"],
  });
}

export function createRefreshToken(user) {
  return jwt.sign({ userId: user.id }, config.REFRESH_TOKEN_SECRET, {
    expiresIn: config.REFRESH_TOKEN_EXPIRES_IN,
    jwtid: randomUUID(),
  });
}

export function readRefreshToken(token) {
  return jwt.verify(token, config.REFRESH_TOKEN_SECRET, {
    algorithms: ["HS256"],
  });
}

export function hashRefreshToken(token) {
  return createHash("sha256").update(token).digest("hex");
}
