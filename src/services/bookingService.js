import { BookingLog } from "../models/BookingLog.js";
import { UserPreference } from "../models/UserPreference.js";
import { decryptText } from "./encryption.js";
import { getTargetBookingDate, runBookingAttempt } from "./libcalBot.js";

export const runOneUserBooking = async (preference, options = {}) => {
  const plainPassword = decryptText(preference.password);
  const result = await runBookingAttempt({
    netId: preference.netId,
    password: plainPassword,
    preferredDay: preference.preferredDay,
    startTime: preference.startTime,
    duration: preference.duration,
    podPreference: preference.podPreference,
    headed: options.headed,
    loginOnly: options.loginOnly
  });

  await BookingLog.create({
    netId: preference.netId,
    status: result.status,
    message: result.message,
    bookedForDate: result.bookedForDate,
    details: {
      preferredDay: preference.preferredDay,
      startTime: preference.startTime,
      duration: preference.duration,
      podPreference: preference.podPreference
    }
  });

  if (result.status === "success" && !options.loginOnly) {
    preference.lastBookingDate = result.bookedForDate;
    await preference.save();
  }

  return result;
};

export const runScheduledBookings = async () => {
  const preferences = await UserPreference.find({});

  const results = [];
  for (const preference of preferences) {
    const targetDate = getTargetBookingDate({
      preferredDay: preference.preferredDay
    });

    if (
      preference.lastBookingDate &&
      preference.lastBookingDate.toDateString() === targetDate.toDateString()
    ) {
      await BookingLog.create({
        netId: preference.netId,
        status: "skipped",
        message: "Skipped because target date was already booked.",
        bookedForDate: targetDate
      });
      results.push({ netId: preference.netId, status: "skipped" });
      continue;
    }

    const result = await runOneUserBooking(preference, { headed: false });
    results.push({ netId: preference.netId, status: result.status, message: result.message });
  }

  return {
    generatedAt: new Date(),
    totalUsers: preferences.length,
    results
  };
};
