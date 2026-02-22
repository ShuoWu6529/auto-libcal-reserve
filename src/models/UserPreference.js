import mongoose from "mongoose";

const validDays = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday"
];

const userPreferenceSchema = new mongoose.Schema(
  {
    netId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true
    },
    password: {
      type: String,
      required: true
    },
    preferredDay: {
      type: String,
      required: true,
      enum: validDays
    },
    startTime: {
      type: String,
      required: true,
      match: /^([01]\d|2[0-3]):([0-5]\d)$/
    },
    duration: {
      type: Number,
      required: true,
      min: 30,
      max: 180
    },
    podPreference: {
      type: String,
      default: "any available"
    },
    lastBookingDate: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

export const UserPreference = mongoose.model("UserPreference", userPreferenceSchema);
