import userModel from "../model/user.model.js";
import { readAccessToken } from "../utils/auth.util.js";

export const authenticate = async (req, res, next) => {
  const token = req.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) {
    return res
      .status(401)
      .json({ success: false, message: "Bearer access token required" });
  }

  const { userId } = readAccessToken(token);
  // Check the current role so revoked permissions take effect before JWT expiry.
  const user = await userModel.findById(userId).select("name email role");
  if (!user) {
    return res
      .status(401)
      .json({ success: false, message: "Account no longer exists" });
  }
  req.user = user;
  next();
};

export const authorizeProductWrite = (req, res, next) => {
  if (!["seller", "admin"].includes(req.user.role)) {
    return res
      .status(403)
      .json({ success: false, message: "Seller or admin account required" });
  }
  next();
};
