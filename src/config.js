import dotenv from "dotenv";

dotenv.config();

const requireValue = (key) => {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
};

export const config = {
  port: Number(process.env.PORT || 3000),
  mongoUri: process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/libcal-booker",
  encryptionKey: requireValue("PASSWORD_ENCRYPTION_KEY"),
  libcalBaseUrl:
    process.env.LIBCAL_BASE_URL || "https://nyu.libcal.com/spaces?lid=5703&gid=0&c=0",
  cronSchedule: process.env.CRON_SCHEDULE || "0 0 * * *",
  bookingReleaseHour: Number(process.env.BOOKING_RELEASE_HOUR || 0),
  playwrightHeaded: String(process.env.PLAYWRIGHT_HEADED || "true") === "true",
  playwrightTimeoutMs: Number(process.env.PLAYWRIGHT_TIMEOUT_MS || 45000)
};
