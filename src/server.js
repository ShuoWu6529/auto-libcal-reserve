import path from "path";
import { fileURLToPath } from "url";
import cors from "cors";
import express from "express";
import { config } from "./config.js";
import { connectDatabase } from "./db.js";
import apiRouter from "./routes/api.js";
import { startBookingScheduler } from "./services/scheduler.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.join(__dirname, "..", "public");

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.static(publicDir));

app.use("/api", apiRouter);

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.use((error, req, res) => {
  console.error(error);
  res.status(500).json({
    error: "Internal server error",
    message: error.message
  });
});

const bootstrap = async () => {
  await connectDatabase();
  startBookingScheduler();

  app.listen(config.port, () => {
    console.log(`Server running on http://localhost:${config.port}`);
  });
};

bootstrap().catch((error) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});
