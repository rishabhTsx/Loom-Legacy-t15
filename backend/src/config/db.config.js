import mongoose from "mongoose";
import { config } from "./env.js";
import dns from "node:dns"

if(!config.isProduction){
  dns.setServers(["8.8.8.8","1.1.1.1"])
}

export const connectDB = async () => {
  await mongoose.connect(config.MONGO_URI);
  console.log("Database connected successfully");
};
