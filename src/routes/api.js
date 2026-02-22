import express from "express";
import { BookingLog } from "../models/BookingLog.js";
import { UserPreference } from "../models/UserPreference.js";
import { runOneUserBooking } from "../services/bookingService.js";
import { encryptText } from "../services/encryption.js";

const router = express.Router();

const sanitizePreference = (preference) => ({
  netId: preference.netId,
  preferredDay: preference.preferredDay,
  startTime: preference.startTime,
  duration: preference.duration,
  podPreference: preference.podPreference,
  lastBookingDate: preference.lastBookingDate,
  updatedAt: preference.updatedAt
});

router.post("/preferences", async (req, res, next) => {
  try {
    const { netId, password, preferredDay, startTime, duration, podPreference } = req.body;
    if (!netId || !password || !preferredDay || !startTime || !duration) {
      return res.status(400).json({
        error: "netId, password, preferredDay, startTime, and duration are required."
      });
    }

    const payload = {
      netId: String(netId).toLowerCase(),
      password: encryptText(password),
      preferredDay,
      startTime,
      duration: Number(duration),
      podPreference: podPreference || "any available"
    };

    const preference = await UserPreference.findOneAndUpdate({ netId: payload.netId }, payload, {
      new: true,
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true
    });

    return res.json({ preference: sanitizePreference(preference) });
  } catch (error) {
    return next(error);
  }
});

router.get("/preferences", async (req, res, next) => {
  try {
    const { netId } = req.query;
    if (!netId) {
      return res.status(400).json({ error: "Query param netId is required." });
    }

    const preference = await UserPreference.findOne({ netId: String(netId).toLowerCase() });
    if (!preference) {
      return res.status(404).json({ error: "Preference not found." });
    }

    return res.json({ preference: sanitizePreference(preference) });
  } catch (error) {
    return next(error);
  }
});

router.post("/test-login", async (req, res, next) => {
  try {
    const { netId } = req.body;
    if (!netId) {
      return res.status(400).json({ error: "netId is required." });
    }

    const preference = await UserPreference.findOne({ netId: String(netId).toLowerCase() });
    if (!preference) {
      return res.status(404).json({ error: "No saved preference found for this netId." });
    }

    const result = await runOneUserBooking(preference, { headed: true, loginOnly: false });
    return res.json({
      status: result.status,
      message: result.message,
      bookedForDate: result.bookedForDate
    });
  } catch (error) {
    return next(error);
  }
});

router.get("/logs", async (req, res, next) => {
  try {
    const { netId } = req.query;
    const filter = netId ? { netId: String(netId).toLowerCase() } : {};

    const logs = await BookingLog.find(filter).sort({ createdAt: -1 }).limit(20);
    return res.json({ logs });
  } catch (error) {
    return next(error);
  }
});

export default router;
