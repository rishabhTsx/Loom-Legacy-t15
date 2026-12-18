import { body } from "express-validator";
import { validateRequest } from "../middlewares/error.middleware.js";

const email = body("email")
  .isString()
  .bail()
  .trim()
  .isEmail()
  .withMessage("Please provide a valid email address")
  .toLowerCase();

// Passwords are compared verbatim. Bcrypt uses at most 72 bytes.
const password = body("password")
  .isString()
  .bail()
  .isLength({ min: 8 })
  .withMessage("Password must contain at least 8 characters")
  .custom((value) => value.trim().length > 0 && Buffer.byteLength(value) <= 72)
  .withMessage("Password cannot be blank or exceed 72 bytes");

export const registerValidator = [
  body("name")
    .isString()
    .bail()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage("Name must contain 2 to 50 characters"),
  email,
  password,
  body("confirmPassword")
    .isString()
    .bail()
    .custom((value, { req }) => value === req.body.password)
    .withMessage("Passwords do not match"),
  validateRequest,
];

export const loginValidator = [email, password, validateRequest];
