import { Medicine } from "../../models/Medicine.js";
import { ApiError } from "../../utils/ApiError.js";

export const getMedicines = async (req, res, next) => {
  try {
    const { search } = req.query;
    const filter = {};
    if (search && search.trim()) {
      const q = new RegExp(search.trim(), "i");
      filter.$or = [{ name: q }, { category: q }];
    }
    const medicines = await Medicine.find(filter).sort({ name: 1 });
    res.status(200).json({ success: true, data: medicines });
  } catch (err) {
    next(err);
  }
};

export const createMedicine = async (req, res, next) => {
  try {
    const { name, category, stock, unit, price } = req.body;
    if (!name || !String(name).trim()) {
      throw new ApiError(400, "Medicine name is required.");
    }
    const qty = Number(stock ?? 0);
    if (Number.isNaN(qty) || qty < 0) {
      throw new ApiError(400, "Stock must be 0 or greater.");
    }

    const exists = await Medicine.findOne({
      name: new RegExp(`^${String(name).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
    });
    if (exists) {
      throw new ApiError(409, "Medicine already exists. Update its stock instead.");
    }

    const medicine = await Medicine.create({
      name: String(name).trim(),
      category: category ? String(category).trim() : "General",
      stock: qty,
      unit: unit ? String(unit).trim() : "tablets",
      price: Math.max(0, Number(price || 0)),
    });

    res.status(201).json({
      success: true,
      message: "Medicine added to inventory.",
      data: medicine,
    });
  } catch (err) {
    next(err);
  }
};

export const updateMedicineStock = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { stock, delta } = req.body;

    const medicine = await Medicine.findById(id);
    if (!medicine) throw new ApiError(404, "Medicine not found.");

    let nextStock = medicine.stock;
    if (delta !== undefined) {
      nextStock = medicine.stock + Number(delta);
    } else if (stock !== undefined) {
      nextStock = Number(stock);
    } else {
      throw new ApiError(400, "Provide stock or delta.");
    }

    if (Number.isNaN(nextStock) || nextStock < 0) {
      throw new ApiError(400, "Stock cannot be negative.");
    }

    medicine.stock = nextStock;
    await medicine.save();

    res.status(200).json({
      success: true,
      message: "Stock updated.",
      data: medicine,
    });
  } catch (err) {
    next(err);
  }
};

