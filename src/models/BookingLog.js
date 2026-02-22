import mongoose from "mongoose";

const bookingLogSchema = new mongoose.Schema(
  {
    netId: {
      type: String,
      required: true,
      trim: true,
      lowercase: true
    },
    status: {
      type: String,
      required: true,
      enum: ["success", "failed", "mfa_timeout", "skipped"]
    },
    message: {
      type: String,
      required: true
    },
    bookedForDate: {
      type: Date,
      default: null
    },
    details: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    }
  },
  {
    timestamps: true
  }
);

bookingLogSchema.index({ netId: 1, createdAt: -1 });

export const BookingLog = mongoose.model("BookingLog", bookingLogSchema);
