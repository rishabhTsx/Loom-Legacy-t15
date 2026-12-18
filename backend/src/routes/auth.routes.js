import express from "express";
import {
  loginValidator,
  registerValidator,
} from "../validators/auth.validator.js";
import {
  getProfileController,
  loginController,
  logoutController,
  refreshController,
  registerController,
} from "../controllers/auth.controller.js";
import { authenticate } from "../middlewares/auth.middleware.js";

const authRoutes = express.Router();

/**
 * @method POST
 * @route /api/auth/register
 * @access public
 * @description Create a user account without starting a session.
 * @param req.body = { name, email, password, confirmPassword }
 */
authRoutes.post("/register", registerValidator, registerController);

/**
 * @method POST
 * @route /api/auth/login
 * @access public
 * @description Return an access token and set the HTTP-only refresh cookie.
 * @param req.body = { email, password }
 */
authRoutes.post("/login", loginValidator, loginController);

/**
 * @method POST
 * @route /api/auth/logout
 * @access authenticated
 * @description Revoke the stored refresh token and clear the cookie.
 * @param req.headers.authorization = Bearer <accessToken>
 */
authRoutes.post("/logout", authenticate, logoutController);

/**
 * @method POST
 * @route /api/auth/refresh-token
 * @access valid refresh cookie
 * @description Rotate the refresh token and return a new access token.
 * @param req.cookies.refreshToken
 */
authRoutes.post("/refresh-token", refreshController);

/**
 * @method GET
 * @route /api/auth/me
 * @access authenticated
 * @description Return the signed-in user's profile.
 * @param req.headers.authorization = Bearer <accessToken>
 */
authRoutes.get("/me", authenticate, getProfileController);

export default authRoutes;
