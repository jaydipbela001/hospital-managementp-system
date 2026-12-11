import { Medicine } from "../../models/Medicine.js";
import { ApiError } from "../../utils/ApiError.js";

const parseDateOrNull = (val) => {
  if (!val) return null;
  if (val instanceof Date && !Number.isNaN(val.getTime())) return val;
  const s = String(val).trim();
  // Support DD-MM-YYYY or DD/MM/YYYY from Excel sheets
  const dmy = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmy) {
    const d = new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const parsed = new Date(s);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const toNum = (val, fallback = 0) => {
  if (val === undefined || val === null || val === "") return fallback;
  const cleaned = typeof val === "string" ? val.replace(/,/g, "").trim() : val;
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};

export const getMedicines = async (req, res, next) => {
  try {
    const { search } = req.query;
    const filter = {};
    if (search && search.trim()) {
      const q = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [
        { name: q },
        { medicineCode: q },
        { genericName: q },
        { category: q },
        { batchNumber: q },
        { storeCode: q },
      ];
    }
    const medicines = await Medicine.find(filter).sort({ name: 1 });
    res.status(200).json({ success: true, data: medicines });
  } catch (err) {
    next(err);
  }
};

export const createMedicine = async (req, res, next) => {
  try {
    const {
      medicineCode,
      name,
      genericName,
      category,
      batchNumber,
      manufacturingDate,
      expiryDate,
      stock,
      unit,
      purchasePrice,
      price,
      mrp,
      supplierName,
      storeCode,
      receivedDate,
      reorderLevel,
    } = req.body;

    if (!name || !String(name).trim()) {
      throw new ApiError(400, "Medicine name is required.");
    }
    const qty = Number(stock ?? 0);
    if (Number.isNaN(qty) || qty < 0) {
      throw new ApiError(400, "Stock must be 0 or greater.");
    }

    const exists = await Medicine.findOne({
      name: new RegExp(
        `^${String(name).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
        "i"
      ),
    });
    if (exists) {
      throw new ApiError(409, "Medicine already exists. Update its stock instead.");
    }

    const medicine = await Medicine.create({
      medicineCode: medicineCode ? String(medicineCode).trim().toUpperCase() : "",
      name: String(name).trim(),
      genericName: genericName ? String(genericName).trim() : "",
      category: category ? String(category).trim() : "General",
      batchNumber: batchNumber ? String(batchNumber).trim() : "",
      manufacturingDate: parseDateOrNull(manufacturingDate),
      expiryDate: parseDateOrNull(expiryDate),
      stock: qty,
      unit: unit ? String(unit).trim() : "Strip",
      purchasePrice: toNum(purchasePrice, 0),
      price: toNum(price, 0),
      mrp: toNum(mrp, 0),
      supplierName: supplierName ? String(supplierName).trim() : "",
      storeCode: storeCode ? String(storeCode).trim().toUpperCase() : "ST-MAIN",
      receivedDate: parseDateOrNull(receivedDate),
      reorderLevel: toNum(reorderLevel, 10),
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

export const bulkImportMedicines = async (req, res, next) => {
  try {
    const { items, mode = "ADD" } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      throw new ApiError(400, "Please provide at least one medicine row to import.");
    }
    if (items.length > 2500) {
      throw new ApiError(400, "Maximum 2,500 rows can be imported at once.");
    }
    if (!["ADD", "SET"].includes(mode)) {
      throw new ApiError(400, "Invalid import mode. Use ADD or SET.");
    }

    // Aggregate multiple batch rows for the same medicine within the sheet
    const grouped = new Map();
    let skipped = 0;

    for (const raw of items) {
      const name = String(raw.name || raw.medicineName || "").trim();
      if (!name) {
        skipped += 1;
        continue;
      }

      const qty = toNum(raw.quantityReceived ?? raw.stock, -1);
      if (qty < 0) {
        skipped += 1;
        continue;
      }

      const key = name.toLowerCase();
      const existing = grouped.get(key);
      const entry = {
        medicineCode: raw.medicineCode ? String(raw.medicineCode).trim().toUpperCase() : existing?.medicineCode || "",
        name,
        genericName: raw.genericName ? String(raw.genericName).trim() : existing?.genericName || "",
        category: raw.category ? String(raw.category).trim() : existing?.category || "General",
        batchNumber: raw.batchNumber ? String(raw.batchNumber).trim() : existing?.batchNumber || "",
        manufacturingDate: parseDateOrNull(raw.manufacturingDate) || existing?.manufacturingDate || null,
        expiryDate: parseDateOrNull(raw.expiryDate) || existing?.expiryDate || null,
        stock: (existing?.stock || 0) + qty,
        unit: raw.unit || raw.stockUnit ? String(raw.unit || raw.stockUnit).trim() : existing?.unit || "Strip",
        purchasePrice: raw.purchasePrice !== undefined && raw.purchasePrice !== "" ? toNum(raw.purchasePrice, 0) : existing?.purchasePrice ?? 0,
        price: raw.price !== undefined && raw.price !== "" ? toNum(raw.price, 0) : existing?.price ?? 0,
        mrp: raw.mrp !== undefined && raw.mrp !== "" ? toNum(raw.mrp, 0) : existing?.mrp ?? 0,
        supplierName: raw.supplierName ? String(raw.supplierName).trim() : existing?.supplierName || "",
        storeCode: raw.storeCode ? String(raw.storeCode).trim().toUpperCase() : existing?.storeCode || "ST-MAIN",
        receivedDate: parseDateOrNull(raw.receivedDate) || existing?.receivedDate || null,
        reorderLevel: raw.reorderLevel !== undefined && raw.reorderLevel !== "" ? toNum(raw.reorderLevel, 10) : existing?.reorderLevel ?? 10,
      };
      grouped.set(key, entry);
    }

    if (grouped.size === 0) {
      throw new ApiError(400, "No valid medicine rows found in the uploaded file.");
    }

    // Match existing records case-insensitively by name or medicineCode
    const existingDocs = await Medicine.find({}).select("_id name medicineCode").lean();
    const byName = new Map(existingDocs.map((d) => [d.name.toLowerCase(), d._id]));
    const byCode = new Map(
      existingDocs.filter((d) => d.medicineCode).map((d) => [d.medicineCode.toUpperCase(), d._id])
    );

    const ops = [];
    let created = 0;
    let updated = 0;

    for (const [key, item] of grouped.entries()) {
      const matchedId = byName.get(key) || (item.medicineCode ? byCode.get(item.medicineCode) : null);
      const { stock, ...meta } = item;

      if (matchedId) {
        updated += 1;
        ops.push({
          updateOne: {
            filter: { _id: matchedId },
            update:
              mode === "ADD"
                ? { $inc: { stock }, $set: meta }
                : { $set: { ...meta, stock } },
          },
        });
      } else {
        created += 1;
        ops.push({
          insertOne: {
            document: item,
          },
        });
      }
    }

    await Medicine.bulkWrite(ops, { ordered: false });

    res.status(200).json({
      success: true,
      message: `Imported ${grouped.size} medicines (${created} added, ${updated} updated).`,
      data: {
        uniqueMedicines: grouped.size,
        created,
        updated,
        skipped,
      },
    });
  } catch (err) {
    next(err);
  }
};

export const updateMedicineStock = async (req, res, next) => {
  try {
    const { id } = req.params;
    const {
      stock,
      delta,
      batchNumber,
      manufacturingDate,
      expiryDate,
      purchasePrice,
      price,
      mrp,
      supplierName,
      storeCode,
      receivedDate,
      reorderLevel,
    } = req.body;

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
    if (batchNumber) medicine.batchNumber = String(batchNumber).trim();
    if (manufacturingDate) medicine.manufacturingDate = parseDateOrNull(manufacturingDate);
    if (expiryDate) medicine.expiryDate = parseDateOrNull(expiryDate);
    if (receivedDate) medicine.receivedDate = parseDateOrNull(receivedDate);
    if (purchasePrice !== undefined && purchasePrice !== "") medicine.purchasePrice = toNum(purchasePrice, medicine.purchasePrice);
    if (price !== undefined && price !== "") medicine.price = toNum(price, medicine.price);
    if (mrp !== undefined && mrp !== "") medicine.mrp = toNum(mrp, medicine.mrp);
    if (supplierName) medicine.supplierName = String(supplierName).trim();
    if (storeCode) medicine.storeCode = String(storeCode).trim().toUpperCase();
    if (reorderLevel !== undefined && reorderLevel !== "") medicine.reorderLevel = toNum(reorderLevel, medicine.reorderLevel);

    await medicine.save();

    res.status(200).json({
      success: true,
      message: "Medicine stock updated successfully.",
      data: medicine,
    });
  } catch (err) {
    next(err);
  }
};
