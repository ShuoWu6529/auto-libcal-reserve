import cron from "node-cron";
import { config } from "../config.js";
import { runScheduledBookings } from "./bookingService.js";

export const startBookingScheduler = () => {
  if (!cron.validate(config.cronSchedule)) {
    throw new Error(`Invalid CRON_SCHEDULE: ${config.cronSchedule}`);
  }

  const task = cron.schedule(config.cronSchedule, async () => {
    try {
      await runScheduledBookings();
    } catch (error) {
      console.error("Scheduled booking run failed:", error);
    }
  });

  return task;
};
