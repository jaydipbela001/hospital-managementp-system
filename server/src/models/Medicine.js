import mongoose from "mongoose";

const medicineSchema = new mongoose.Schema(
  {
    medicineCode: {
      type: String,
      trim: true,
      uppercase: true,
      index: true,
      default: "",
    },
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    genericName: {
      type: String,
      trim: true,
      default: "",
    },
    category: {
      type: String,
      trim: true,
      default: "General",
    },
    batchNumber: {
      type: String,
      trim: true,
      default: "",
    },
    manufacturingDate: {
      type: Date,
      default: null,
    },
    expiryDate: {
      type: Date,
      default: null,
    },
    stock: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    unit: {
      type: String,
      trim: true,
      default: "Strip",
    },
    purchasePrice: {
      type: Number,
      min: 0,
      default: 0,
    },
    price: {
      type: Number,
      min: 0,
      default: 0,
    },
    mrp: {
      type: Number,
      min: 0,
      default: 0,
    },
    supplierName: {
      type: String,
      trim: true,
      default: "",
    },
    storeCode: {
      type: String,
      trim: true,
      uppercase: true,
      default: "ST-MAIN",
    },
    receivedDate: {
      type: Date,
      default: null,
    },
    reorderLevel: {
      type: Number,
      min: 0,
      default: 10,
    },
  },
  { timestamps: true }
);

export const Medicine =
  mongoose.models.Medicine || mongoose.model("Medicine", medicineSchema);
export default Medicine;
