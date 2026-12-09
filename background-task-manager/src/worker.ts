import dotenv from "dotenv";
dotenv.config();

import mongoose from "mongoose";
import { createEmailWorker } from "./emailWorker";
import { startScheduler } from "./scheduler";
import { transporter } from "./transporter";

// Connect to MongoDB
const connectDB = async () => {
  try {
    const mongoUri = process.env.MONGO_URI || "mongodb://localhost:27017/ta-appointment";
    await mongoose.connect(mongoUri);
    console.log("✅ MongoDB connected successfully");
  } catch (error) {
    console.error("❌ MongoDB connection error:", error);
    process.exit(1);
  }
};

// Initialize database connection
connectDB().then(() => {
  // Start the scheduler after DB connection
  startScheduler();
  console.log("✅ Background task manager initialized");
});

const worker = createEmailWorker(
  {
    connection: {
      host: process.env.REDDIS_HOST,
      port: process.env.REDDIS_PORT ? parseInt(process.env.REDDIS_PORT) : 6379,
      password: process.env.REDDIS_PASSWORD,
    },
    concurrency: 5,
  },
  process.env.EMAIL_USER,
  (message) => transporter.sendMail(message)
);

worker.on("completed", (job) => console.log(`Job ${job.id} done!`));
worker.on("failed", (job, err) =>
  console.error(`Job ${job?.id} failed: ${err.message}`)
);

// Graceful shutdown
process.on("SIGINT", async () => {
  console.log("\n🛑 Shutting down gracefully...");
  await worker.close();
  await mongoose.connection.close();
  console.log("✅ Shutdown complete");
  process.exit(0);
});
