import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import userModel from "../model/user.model.js";
import { config } from "../config/env.js";
import {
  createAccessToken,
  createRefreshToken,
  hashRefreshToken,
  readRefreshToken,
} from "../utils/auth.util.js";

const cookieOptions = {
  httpOnly: true,
  secure: config.isProduction,
  sameSite: config.isProduction ? "none" : "lax",
  path: "/",
};

const publicUser = ({ id, name, email, role }) => ({ id, name, email, role });

function sendSession(res, user, refreshToken, message) {
  const accessToken = createAccessToken(user);
  res.cookie("refreshToken", refreshToken, {
    ...cookieOptions,
    expires: new Date(jwt.decode(refreshToken).exp * 1000),
  });
  res.json({
    success: true,
    message,
    data: { user: publicUser(user), accessToken },
  });
}

export const registerController = async (req, res) => {
  const { email, name, password } = req.body;
  const user = await userModel.create({
    email,
    name,
    passwordHash: await bcrypt.hash(password, 10),
  });
  res.status(201).json({
    success: true,
    message: "User registered successfully",
    data: { user: publicUser(user) },
  });
};

export const loginController = async (req, res) => {
  const { email, password } = req.body;
  const user = await userModel.findOne({ email });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res
      .status(401)
      .json({ success: false, message: "Invalid email or password" });
  }

  const refreshToken = createRefreshToken(user);
  user.refreshToken = hashRefreshToken(refreshToken);
  await user.save();
  sendSession(res, user, refreshToken, "User logged in successfully");
};

export const refreshController = async (req, res) => {
  const token = req.cookies.refreshToken;
  if (!token) {
    return res
      .status(401)
      .json({ success: false, message: "Refresh token required" });
  }
  const { userId } = readRefreshToken(token);
  const newToken = createRefreshToken({ id: userId });
  // Only one request can exchange the current token. Replays leave the new session intact.
  const user = await userModel.findOneAndUpdate(
    { _id: userId, refreshToken: hashRefreshToken(token) },
    { $set: { refreshToken: hashRefreshToken(newToken) } },
    { returnDocument: "after" },
  );
  if (!user) {
    return res
      .status(401)
      .json({ success: false, message: "Invalid refresh token" });
  }
  sendSession(res, user, newToken, "Tokens rotated successfully");
};

export const logoutController = async (req, res) => {
  await userModel.updateOne(
    { _id: req.user.id },
    { $unset: { refreshToken: 1 } },
  );
  res.clearCookie("refreshToken", cookieOptions);
  res.json({ success: true, message: "Logged out successfully" });
};

export const getProfileController = (req, res) => {
  res.json({ success: true, data: { user: publicUser(req.user) } });
};
