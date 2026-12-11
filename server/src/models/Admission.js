import mongoose from "mongoose";

export const ADMISSION_STATUSES = ["ADMITTED", "DISCHARGED"];

const admissionSchema = new mongoose.Schema(
  {
    admissionCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Patient",
      required: true,
      index: true,
    },
    roomId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Room",
      required: true,
      index: true,
    },
    bedNumber: {
      type: String,
      uppercase: true,
      trim: true,
      default: "B01",
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    reason: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ADMISSION_STATUSES,
      default: "ADMITTED",
      index: true,
    },
    admittedAt: {
      type: Date,
      default: Date.now,
    },
    expectedDischargeAt: {
      type: Date,
      default: null,
    },
    dischargedAt: {
      type: Date,
      default: null,
    },
    dischargeSummary: {
      type: String,
      trim: true,
      default: "",
    },
    admittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    dischargedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

export const Admission =
  mongoose.models.Admission || mongoose.model("Admission", admissionSchema);
export default Admission;

