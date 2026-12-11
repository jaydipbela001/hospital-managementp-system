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

    if (req.user?.role === "PATIENT") {
      const ownPatient = await Patient.findOne({
        userId: req.user.id || req.user._id,
      }).select("_id");
      if (!ownPatient) {
        return res.status(200).json({
          success: true,
          data: [],
          meta: { page: 1, limit: 50, total: 0, totalPages: 1 },
        });
      }
      filter.patientId = ownPatient._id;
    } else if (patientId) {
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
        { "walkInPatient.name": regex },
        { "walkInPatient.phone": regex },
        ...(patientIds.length > 0 ? [{ patientId: { $in: patientIds } }] : []),
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const take = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));
    const skip = (pageNum - 1) * take;

    const [bills, total] = await Promise.all([
      PharmacyBill.find(filter)
        .populate("patientId", "name phone patientCode gender dateOfBirth address")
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
      patientId = null,
      walkInPatient = null,
      appointmentId = null,
      items,
      discount = 0,
      discountPercent,
      tax = 0,
      taxPercent,
      paymentMethod = "CASH",
      paymentStatus = "PAID",
      notes = "",
    } = req.body;

    let patient = null;
    let normalizedWalkIn = { name: "", phone: "", gender: "OTHER" };

    if (patientId) {
      patient = await Patient.findById(patientId).select("_id name");
      if (!patient) {
        throw new ApiError(404, "Selected patient not found.");
      }
    } else if (walkInPatient && String(walkInPatient.name || "").trim()) {
      normalizedWalkIn = {
        name: String(walkInPatient.name).trim(),
        phone: String(walkInPatient.phone || "").trim(),
        gender: ["MALE", "FEMALE", "OTHER"].includes(walkInPatient.gender)
          ? walkInPatient.gender
          : "OTHER",
      };
    } else {
      throw new ApiError(400, "Please select a patient or enter walk-in patient name.");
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
    const safeDiscountPct =
      discountPercent !== undefined
        ? Math.min(100, Math.max(0, Number(discountPercent || 0)))
        : 0;
    const safeDiscount =
      discountPercent !== undefined
        ? Number(((subtotal * safeDiscountPct) / 100).toFixed(2))
        : Math.min(subtotal, Math.max(0, Number(discount || 0)));

    const taxableAmount = Math.max(0, Number((subtotal - safeDiscount).toFixed(2)));
    const safeTaxPct =
      taxPercent !== undefined
        ? Math.min(100, Math.max(0, Number(taxPercent || 0)))
        : 0;
    const safeTax =
      taxPercent !== undefined
        ? Number(((taxableAmount * safeTaxPct) / 100).toFixed(2))
        : Math.max(0, Number(tax || 0));

    const totalAmount = Math.max(
      0,
      Number((taxableAmount + safeTax).toFixed(2))
    );

    const createdBy = req.user?.id || req.user?._id;
    if (!createdBy) {
      throw new ApiError(401, "Authentication required. Please sign in again.");
    }

    const billNumber = await generateBillNumber();
    const bill = await PharmacyBill.create({
      billNumber,
      patientId: patient ? patient._id : null,
      walkInPatient: patient ? undefined : normalizedWalkIn,
      appointmentId: appointmentId || null,
      items: normalizedItems,
      subtotal,
      discountPercent: safeDiscountPct,
      discount: safeDiscount,
      taxPercent: safeTaxPct,
      tax: safeTax,
      totalAmount,
      paymentMethod,
      paymentStatus,
      notes: String(notes || "").trim(),
      createdBy,
    });

    if (appointmentId) {
      await Appointment.findOneAndUpdate(
        { _id: appointmentId, pharmacyStatus: "PENDING" },
        { pharmacyStatus: "DISPENSED" }
      );
    }

    const populated = await PharmacyBill.findById(bill._id)
      .populate("patientId", "name phone patientCode gender dateOfBirth address")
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
      .populate("patientId", "name phone patientCode gender dateOfBirth address")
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

