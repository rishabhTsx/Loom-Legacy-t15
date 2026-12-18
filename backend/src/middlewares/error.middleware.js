import jwt from "jsonwebtoken";
import multer from "multer";
import { validationResult } from "express-validator";

export function validateRequest(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();
  const errors = result
    .array({ onlyFirstError: true })
    .map(({ path, msg }) => ({
      field: path || "body",
      message: msg,
    }));
  res.status(400).json({ success: false, errors });
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  const invalid = (field, message, status = 400) =>
    res.status(status).json({ success: false, errors: [{ field, message }] });

  if (error instanceof jwt.JsonWebTokenError) {
    return res
      .status(401)
      .json({ success: false, message: "Invalid or expired token" });
  }
  if (
    error.name === "VersionError" ||
    (error.code === 11000 && error.keyPattern?.user)
  ) {
    return res.status(409).json({
      success: false,
      message: "Cart changed. Refresh and try again.",
    });
  }
  if (error.code === 11000 && error.keyPattern?.email) {
    return invalid("email", "Email already registered", 409);
  }
  if (error.type === "entity.parse.failed")
    return invalid("body", "Malformed JSON");
  if (error.type === "entity.too.large")
    return invalid("body", "Request body too large", 413);
  if (error instanceof multer.MulterError)
    return invalid(error.field || "images", error.message);
  if (error.name === "ValidationError" && error.errors) {
    const errors = Object.values(error.errors).map(({ path, message }) => ({
      field: path,
      message,
    }));
    return res.status(400).json({ success: false, errors });
  }

  console.error("Request failed", error.name, error.code || req.path);
  res.status(500).json({ success: false, message: "Internal server error" });
}
