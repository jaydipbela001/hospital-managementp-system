import { PharmacyBill } from "../../models/PharmacyBill.js";
import { Patient } from "../../models/Patient.js";
import { Medicine } from "../../models/Medicine.js";
import { Appointment } from "../../models/Appointment.js";
import { ApiError } from "../../utils/ApiError.js";

const generateBillNumber = async () => {
  const year = new Date().getFullYear();
  const prefix = `BILL-${year}-`;
  const latest = await PharmacyBill.findOne({
    billNumber: { $regex: `^${prefix}` },
  })
    .sort({ createdAt: -1 })
    .select("billNumber");

  if (!latest) return `${prefix}0001`;
  const parts = latest.billNumber.split("-");
  const nextNum = parseInt(parts[2], 10) + 1;
  return `${prefix}${String(nextNum).padStart(4, "0")}`;
};

export const getBills = async (req, res, next) => {
  try {
    const { search, paymentStatus, patientId, page = 1, limit = 50 } = req.query;
    const filter = {};

    if (paymentStatus && ["PAID", "PENDING"].includes(paymentStatus)) {
      filter.paymentStatus = paymentStatus;
    }
    if (patientId) {
      filter.patientId = patientId;
    }
    if (search && search.trim()) {
      const q = search.trim();
      const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      const matchingPatients = await Patient.find({
        $or: [{ name: regex }, { phone: regex }, { patientCode: regex }],
      }).select("_id");
      const patientIds = matchingPatients.map((p) => p._id);

      filter.$or = [
        { billNumber: regex },
        ...(patientIds.length > 0 ? [{ patientId: { $in: patientIds } }] : []),
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const take = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));
    const skip = (pageNum - 1) * take;

    const [bills, total] = await Promise.all([
      PharmacyBill.find(filter)
        .populate("patientId", "name phone patientCode gender")
        .populate("createdBy", "name")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(take),
      PharmacyBill.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: bills,
      meta: {
        page: pageNum,
        limit: take,
        total,
        totalPages: Math.ceil(total / take) || 1,
      },
    });
  } catch (err) {
    next(err);
  }
};

export const createBill = async (req, res, next) => {
  const deductedItems = [];
  try {
    const {
      patientId,
      appointmentId = null,
      items,
      discount = 0,
      tax = 0,
      paymentMethod = "CASH",
      paymentStatus = "PAID",
      notes = "",
    } = req.body;

    if (!patientId) {
      throw new ApiError(400, "Patient selection is required.");
    }
    const patient = await Patient.findById(patientId).select("_id name");
    if (!patient) {
      throw new ApiError(404, "Selected patient not found.");
    }

    if (!Array.isArray(items) || items.length === 0) {
      throw new ApiError(400, "At least one medicine item is required.");
    }

    const normalizedItems = [];
    for (const raw of items) {
      const qty = Number(raw.quantity);
      if (!Number.isFinite(qty) || qty < 1) {
        throw new ApiError(400, "Item quantity must be at least 1.");
      }

      let medicineDoc = null;
      if (raw.medicineId) {
        medicineDoc = await Medicine.findById(raw.medicineId);
        if (!medicineDoc) {
          throw new ApiError(404, "Referenced medicine not found in inventory.");
        }
        if (medicineDoc.stock < qty) {
          throw new ApiError(
            400,
            `Insufficient stock for ${medicineDoc.name} (available: ${medicineDoc.stock}).`
          );
        }
      }

      const name = String(raw.medicineName || medicineDoc?.name || "").trim();
      if (!name) {
        throw new ApiError(400, "Medicine name is required for every item.");
      }

      const unitPrice = Number(
        raw.unitPrice !== undefined ? raw.unitPrice : medicineDoc?.price ?? 0
      );
      if (!Number.isFinite(unitPrice) || unitPrice < 0) {
        throw new ApiError(400, "Unit price must be 0 or greater.");
      }

      normalizedItems.push({
        medicineId: medicineDoc ? medicineDoc._id : null,
        medicineName: name,
        quantity: qty,
        unitPrice,
        total: Number((qty * unitPrice).toFixed(2)),
      });
    }

    // Atomically deduct stock for inventory-linked items
    for (const item of normalizedItems) {
      if (!item.medicineId) continue;
      const updated = await Medicine.findOneAndUpdate(
        { _id: item.medicineId, stock: { $gte: item.quantity } },
        { $inc: { stock: -item.quantity } },
        { new: true }
      );
      if (!updated) {
        throw new ApiError(
          409,
          `Insufficient stock for ${item.medicineName}. Please refresh and try again.`
        );
      }
      deductedItems.push({ medicineId: item.medicineId, quantity: item.quantity });
    }

    const subtotal = Number(
      normalizedItems.reduce((sum, i) => sum + i.total, 0).toFixed(2)
    );
    const safeDiscount = Math.min(
      subtotal,
      Math.max(0, Number(discount || 0))
    );
    const safeTax = Math.max(0, Number(tax || 0));
    const totalAmount = Math.max(
      0,
      Number((subtotal - safeDiscount + safeTax).toFixed(2))
    );

    const billNumber = await generateBillNumber();
    const bill = await PharmacyBill.create({
      billNumber,
      patientId: patient._id,
      appointmentId: appointmentId || null,
      items: normalizedItems,
      subtotal,
      discount: safeDiscount,
      tax: safeTax,
      totalAmount,
      paymentMethod,
      paymentStatus,
      notes: String(notes || "").trim(),
      createdBy: req.user._id,
    });

    if (appointmentId) {
      await Appointment.findOneAndUpdate(
        { _id: appointmentId, pharmacyStatus: "PENDING" },
        { pharmacyStatus: "DISPENSED" }
      );
    }

    const populated = await PharmacyBill.findById(bill._id)
      .populate("patientId", "name phone patientCode gender")
      .populate("createdBy", "name");

    res.status(201).json({
      success: true,
      message: `Bill ${billNumber} created successfully.`,
      data: populated,
    });
  } catch (err) {
    // Roll back any stock deductions if bill creation failed
    for (const d of deductedItems) {
      await Medicine.findByIdAndUpdate(d.medicineId, {
        $inc: { stock: d.quantity },
      }).catch(() => {});
    }
    next(err);
  }
};

export const updateBillStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { paymentStatus, paymentMethod } = req.body;

    if (!["PAID", "PENDING"].includes(paymentStatus)) {
      throw new ApiError(400, "Invalid payment status.");
    }

    const update = { paymentStatus };
    if (paymentMethod && ["CASH", "CARD", "UPI", "INSURANCE"].includes(paymentMethod)) {
      update.paymentMethod = paymentMethod;
    }

    const bill = await PharmacyBill.findByIdAndUpdate(id, update, { new: true })
      .populate("patientId", "name phone patientCode gender")
      .populate("createdBy", "name");

    if (!bill) {
      throw new ApiError(404, "Bill not found.");
    }

    res.status(200).json({
      success: true,
      message: `Bill marked as ${paymentStatus}.`,
      data: bill,
    });
  } catch (err) {
    next(err);
  }
};

