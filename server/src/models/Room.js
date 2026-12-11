import mongoose from "mongoose";

export const ROOM_WARDS = ["GENERAL", "SEMI_PRIVATE", "PRIVATE", "ICU"];
export const ROOM_STATUSES = ["AVAILABLE", "OCCUPIED", "MAINTENANCE"];

export const buildBeds = (count = 1) =>
  Array.from({ length: Math.max(1, count) }, (_, i) => ({
    bedNumber: `B${String(i + 1).padStart(2, "0")}`,
    status: "AVAILABLE",
  }));

const bedSchema = new mongoose.Schema(
  {
    bedNumber: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ROOM_STATUSES,
      default: "AVAILABLE",
    },
  },
  { _id: false }
);

const roomSchema = new mongoose.Schema(
  {
    roomNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    ward: {
      type: String,
      enum: ROOM_WARDS,
      default: "GENERAL",
      index: true,
    },
    floor: {
      type: String,
      trim: true,
      default: "1st Floor",
    },
    dailyRate: {
      type: Number,
      required: true,
      min: 0,
      default: 1000,
    },
    bedCount: {
      type: Number,
      min: 1,
      default: 1,
    },
    beds: {
      type: [bedSchema],
      default: () => buildBeds(1),
    },
    status: {
      type: String,
      enum: ROOM_STATUSES,
      default: "AVAILABLE",
      index: true,
    },
    notes: {
      type: String,
      trim: true,
      default: "",
    },
  },
  { timestamps: true }
);

export const Room = mongoose.models.Room || mongoose.model("Room", roomSchema);
export default Room;

