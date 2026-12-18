import mongoose from "mongoose";
import { connectDB } from "../config/db.config.js";
import userModel from "../model/user.model.js";

// Only a server operator can assign these roles. Registration always creates a user.
const role = process.argv[2];
const email = process.argv[3]?.trim().toLowerCase();
if (!["seller", "admin"].includes(role) || !email) {
  throw new Error(
    "Usage: npm run promote-admin -- email@example.com or npm run promote-seller -- email@example.com",
  );
}

await connectDB();
try {
  const result = await userModel.updateOne(
    { email },
    { $set: { role } },
    { runValidators: true },
  );
  if (!result.matchedCount) throw new Error("Account not found");
  console.log(`Assigned the ${role} role to ${email}`);
} finally {
  await mongoose.disconnect();
}
