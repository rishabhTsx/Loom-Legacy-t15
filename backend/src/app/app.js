import express from "express";
import cors from "cors";
import authRoutes from "../routes/auth.routes.js";
import cookieParser from "cookie-parser";
import cartRoutes from "../routes/cart.routes.js";
import productRoutes from "../routes/product.routes.js";
import { errorHandler } from "../middlewares/error.middleware.js";
import { config } from "../config/env.js";

const app = express();

const allowedOrigins = config.isProduction
  ? [config.FRONTEND_URL]
  : [config.FRONTEND_URL, "http://localhost:5173"];

app.use(cors({ origin: allowedOrigins, credentials: true }));

app.use(express.json());
app.use(cookieParser());

app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/cart", cartRoutes);
app.use((req, res) => {
  res.status(404).json({ success: false, message: "Route not found" });
});
app.use(errorHandler);

export default app;
