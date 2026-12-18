import app from "./app/app.js";
import { connectDB } from "./config/db.config.js";
import { config } from "./config/env.js";

if (
  !config.ACCESS_TOKEN_SECRET ||
  !config.REFRESH_TOKEN_SECRET ||
  config.ACCESS_TOKEN_SECRET === config.REFRESH_TOKEN_SECRET
) {
  throw new Error("Configure distinct access and refresh token secrets.");
}
await connectDB();
app.listen(config.PORT, () => {
  console.log("Server started successfully");
});
