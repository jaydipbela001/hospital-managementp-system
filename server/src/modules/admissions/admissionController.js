import { Room, ROOM_WARDS, ROOM_STATUSES, buildBeds } from "../../models/Room.js";
import { Admission } from "../../models/Admission.js";
import { Patient } from "../../models/Patient.js";
import { ApiError } from "../../utils/ApiError.js";

const syncRoomStatusFromBeds = (beds) => {
  if (beds.some((b) => b.status === "AVAILABLE")) return "AVAILABLE";
  if (beds.some((b) => b.status === "OCCUPIED")) return "OCCUPIED";
  return "MAINTENANCE";
};

const generateAdmissionCode = async () => {
  const year = new Date().getFullYear();
  const prefix = `ADM-${year}-`;
  const latest = await Admission.findOne({ admissionCode: { $regex: `^${prefix}` } })
    .sort({ createdAt: -1 })
    .select("admissionCode");

  if (!latest) return `${prefix}0001`;
  const nextNum = parseInt(latest.admissionCode.split("-")[2], 10) + 1;
  return `${prefix}${String(nextNum).padStart(4, "0")}`;
};

export const getRooms = async (req, res, next) => {
  try {
    const { ward, status, search, page = 1, limit = 12 } = req.query;
    const filter = {};

    if (ward && ROOM_WARDS.includes(ward)) filter.ward = ward;
    if (status && ROOM_STATUSES.includes(status)) filter.status = status;
    if (search?.trim()) {
      const term = search.trim();
      const regex = { $regex: term, $options: "i" };
      const matchingPatients = await Patient.find({
        $or: [{ name: regex }, { patientCode: regex }, { phone: regex }],
      }).distinct("_id");

      const matchingOccupiedRoomIds = matchingPatients.length
        ? await Admission.find({
            status: "ADMITTED",
            patientId: { $in: matchingPatients },
          }).distinct("roomId")
        : [];

      filter.$or = [
        { roomNumber: regex },
        { floor: regex },
        ...(matchingOccupiedRoomIds.length
          ? [{ _id: { $in: matchingOccupiedRoomIds } }]
          : []),
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const take = Math.min(100, Math.max(1, parseInt(limit, 10) || 12));
    const skip = (pageNum - 1) * take;

    const [rooms, total, activeAdmissions, bookingCounts, allRooms] = await Promise.all([
      Room.find(filter).sort({ ward: 1, roomNumber: 1 }).skip(skip).limit(take).lean(),
      Room.countDocuments(filter),
      Admission.find({ status: "ADMITTED" })
        .populate("patientId", "name patientCode phone gender bloodGroup")
        .populate("doctorId", "name")
        .lean(),
      Admission.aggregate([
        { $group: { _id: "$roomId", totalBookings: { $sum: 1 } } },
      ]),
      Room.find({}).select("status").lean(),
    ]);

    const admissionsByRoom = new Map();
    for (const adm of activeAdmissions) {
      const key = String(adm.roomId);
      if (!admissionsByRoom.has(key)) admissionsByRoom.set(key, []);
      admissionsByRoom.get(key).push(adm);
    }
    const bookingsByRoom = new Map(
      bookingCounts.map((b) => [String(b._id), b.totalBookings])
    );

    const enrichedRooms = rooms.map((room) => {
      const beds =
        Array.isArray(room.beds) && room.beds.length > 0
          ? room.beds
          : [{ bedNumber: "B01", status: room.status }];
      const roomAdmissions = admissionsByRoom.get(String(room._id)) || [];
      const availableBeds = beds.filter((b) => b.status === "AVAILABLE").length;
      const occupiedBeds = beds.filter((b) => b.status === "OCCUPIED").length;
      return {
        ...room,
        beds,
        totalBeds: beds.length,
        availableBeds,
        occupiedBeds,
        totalBookings: bookingsByRoom.get(String(room._id)) || 0,
        activeAdmissions: roomAdmissions,
        activeAdmission: roomAdmissions[0] || null,
      };
    });

    const summary = allRooms.reduce(
      (acc, r) => {
        acc.total += 1;
        if (r.status === "AVAILABLE") acc.available += 1;
        else if (r.status === "OCCUPIED") acc.occupied += 1;
        else if (r.status === "MAINTENANCE") acc.maintenance += 1;
        return acc;
      },
      { total: 0, available: 0, occupied: 0, maintenance: 0 }
    );

    res.status(200).json({
      success: true,
      data: enrichedRooms,
      meta: {
        summary,
        page: pageNum,
        limit: take,
        total,
        totalPages: Math.max(1, Math.ceil(total / take)),
      },
    });
  } catch (err) {
    next(err);
  }
};

export const createRoom = async (req, res, next) => {
  try {
    const {
      roomNumber,
      ward = "GENERAL",
      floor = "1st Floor",
      dailyRate = 1000,
      bedCount = 1,
      notes = "",
    } = req.body;

    if (!roomNumber?.trim()) {
      throw new ApiError(400, "Room number is required.");
    }
    if (!ROOM_WARDS.includes(ward)) {
      throw new ApiError(400, "Invalid ward type.");
    }
    const rate = Number(dailyRate);
    if (Number.isNaN(rate) || rate < 0) {
      throw new ApiError(400, "Daily rate must be a non-negative number.");
    }
    const bedsNum = parseInt(bedCount, 10) || 1;
    if (bedsNum < 1 || bedsNum > 100) {
      throw new ApiError(400, "Bed count must be between 1 and 100.");
    }

    const normalized = roomNumber.trim().toUpperCase();
    const exists = await Room.exists({ roomNumber: normalized });
    if (exists) {
      throw new ApiError(409, `Room ${normalized} already exists.`);
    }

    const room = await Room.create({
      roomNumber: normalized,
      ward,
      floor: floor.trim() || "1st Floor",
      dailyRate: rate,
      bedCount: bedsNum,
      beds: buildBeds(bedsNum),
      notes: notes.trim(),
    });

    res.status(201).json({
      success: true,
      message: `Room ${room.roomNumber} created.`,
      data: room,
    });
  } catch (err) {
    next(err);
  }
};

export const updateRoomStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!["AVAILABLE", "MAINTENANCE"].includes(status)) {
      throw new ApiError(400, "Status can only be set to AVAILABLE or MAINTENANCE.");
    }

    const room = await Room.findById(id);
    if (!room) throw new ApiError(404, "Room not found.");
    if (room.status === "OCCUPIED") {
      throw new ApiError(409, "Cannot change status of an occupied room. Discharge the patient first.");
    }

    room.status = status;
    await room.save();

    res.status(200).json({
      success: true,
      message: `Room ${room.roomNumber} marked ${status}.`,
      data: room,
    });
  } catch (err) {
    next(err);
  }
};

export const deleteRoom = async (req, res, next) => {
  try {
    const { id } = req.params;
    const room = await Room.findById(id);
    if (!room) throw new ApiError(404, "Room not found.");

    const hasOccupiedBed =
      room.status === "OCCUPIED" ||
      (Array.isArray(room.beds) && room.beds.some((b) => b.status === "OCCUPIED"));
    if (hasOccupiedBed) {
      throw new ApiError(409, "Cannot remove a room with occupied beds. Discharge patients first.");
    }

    const hasHistory = await Admission.exists({ roomId: id });
    if (hasHistory) {
      throw new ApiError(409, "Room has admission history. Mark it Maintenance instead.");
    }

    await room.deleteOne();
    res.status(200).json({
      success: true,
      message: `Room ${room.roomNumber} removed.`,
    });
  } catch (err) {
    next(err);
  }
};

export const getAdmissions = async (req, res, next) => {
  try {
    const { status, ward, search, page = 1, limit = 15 } = req.query;
    const andClauses = [];

    if (status && ["ADMITTED", "DISCHARGED"].includes(status)) {
      andClauses.push({ status });
    }
    if (ward && ROOM_WARDS.includes(ward)) {
      const wardRoomIds = await Room.find({ ward }).distinct("_id");
      andClauses.push({ roomId: { $in: wardRoomIds } });
    }
    if (search?.trim()) {
      const regex = { $regex: search.trim(), $options: "i" };
      const [patIds, roomIds] = await Promise.all([
        Patient.find({ $or: [{ name: regex }, { patientCode: regex }, { phone: regex }] }).distinct("_id"),
        Room.find({ roomNumber: regex }).distinct("_id"),
      ]);
      andClauses.push({
        $or: [
          { admissionCode: regex },
          { reason: regex },
          ...(patIds.length ? [{ patientId: { $in: patIds } }] : []),
          ...(roomIds.length ? [{ roomId: { $in: roomIds } }] : []),
        ],
      });
    }

    const filter = andClauses.length ? { $and: andClauses } : {};

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const take = Math.min(50, Math.max(1, parseInt(limit, 10) || 15));
    const skip = (pageNum - 1) * take;

    const [admissions, total] = await Promise.all([
      Admission.find(filter)
        .populate("patientId", "name patientCode phone gender bloodGroup")
        .populate("roomId", "roomNumber ward floor dailyRate")
        .populate("doctorId", "name")
        .sort({ admittedAt: -1 })
        .skip(skip)
        .limit(take)
        .lean(),
      Admission.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: admissions,
      meta: {
        page: pageNum,
        limit: take,
        total,
        totalPages: Math.max(1, Math.ceil(total / take)),
      },
    });
  } catch (err) {
    next(err);
  }
};

export const admitPatient = async (req, res, next) => {
  let lockedRoomId = null;
  let lockedBedNumber = null;
  let usedBedLock = false;
  try {
    const {
      patientId,
      roomId,
      bedNumber = "",
      doctorId = null,
      reason,
      expectedDischargeAt = null,
    } = req.body;

    if (!patientId || !roomId || !reason?.trim()) {
      throw new ApiError(400, "Patient, room, and admission reason are required.");
    }

    let parsedExpectedDischarge = null;
    if (expectedDischargeAt) {
      parsedExpectedDischarge = new Date(expectedDischargeAt);
      if (Number.isNaN(parsedExpectedDischarge.getTime())) {
        throw new ApiError(400, "Invalid expected discharge date.");
      }
    }

    const patient = await Patient.findById(patientId).select("_id name");
    if (!patient) {
      throw new ApiError(404, "Patient not found.");
    }

    const alreadyAdmitted = await Admission.exists({ patientId, status: "ADMITTED" });
    if (alreadyAdmitted) {
      throw new ApiError(409, `${patient.name} is already admitted to a room.`);
    }

    const existingRoom = await Room.findById(roomId);
    if (!existingRoom) {
      throw new ApiError(404, "Selected room not found.");
    }

    let room;
    let assignedBed = "B01";

    if (Array.isArray(existingRoom.beds) && existingRoom.beds.length > 0) {
      const requestedBed = bedNumber.trim().toUpperCase();
      const targetBed =
        requestedBed ||
        existingRoom.beds.find((b) => b.status === "AVAILABLE")?.bedNumber;

      if (!targetBed) {
        throw new ApiError(409, "No available beds in the selected room.");
      }

      // Atomically claim the specific bed so concurrent requests cannot double-book it.
      room = await Room.findOneAndUpdate(
        {
          _id: roomId,
          beds: { $elemMatch: { bedNumber: targetBed, status: "AVAILABLE" } },
        },
        { $set: { "beds.$.status": "OCCUPIED" } },
        { new: true }
      );
      if (!room) {
        throw new ApiError(409, `Bed ${targetBed} is not available.`);
      }
      assignedBed = targetBed;
      lockedBedNumber = targetBed;
      usedBedLock = true;
      room.status = syncRoomStatusFromBeds(room.beds);
      await room.save();
    } else {
      // Legacy 1-bed room without beds array
      room = await Room.findOneAndUpdate(
        { _id: roomId, status: "AVAILABLE" },
        { status: "OCCUPIED" },
        { new: true }
      );
      if (!room) {
        throw new ApiError(409, "Selected room is not available.");
      }
    }
    lockedRoomId = room._id;

    const admissionCode = await generateAdmissionCode();
    const admission = await Admission.create({
      admissionCode,
      patientId,
      roomId: room._id,
      bedNumber: assignedBed,
      doctorId: doctorId || null,
      reason: reason.trim(),
      expectedDischargeAt: parsedExpectedDischarge,
      admittedBy: req.user?.id || null,
    });

    const populated = await Admission.findById(admission._id)
      .populate("patientId", "name patientCode phone gender bloodGroup")
      .populate("roomId", "roomNumber ward floor dailyRate")
      .populate("doctorId", "name");

    res.status(201).json({
      success: true,
      message: `${patient.name} admitted to Room ${room.roomNumber} (${assignedBed}).`,
      data: populated,
    });
  } catch (err) {
    // Roll back bed/room lock if admission creation failed after claiming it.
    if (lockedRoomId) {
      if (usedBedLock && lockedBedNumber) {
        const rbRoom = await Room.findOneAndUpdate(
          { _id: lockedRoomId, "beds.bedNumber": lockedBedNumber },
          { $set: { "beds.$.status": "AVAILABLE" } },
          { new: true }
        ).catch(() => null);
        if (rbRoom) {
          rbRoom.status = syncRoomStatusFromBeds(rbRoom.beds);
          await rbRoom.save().catch(() => {});
        }
      } else {
        await Room.findByIdAndUpdate(lockedRoomId, { status: "AVAILABLE" }).catch(() => {});
      }
    }
    next(err);
  }
};

export const dischargePatient = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { dischargeSummary = "" } = req.body || {};

    const now = new Date();
    const admission = await Admission.findOneAndUpdate(
      { _id: id, status: "ADMITTED" },
      {
        status: "DISCHARGED",
        dischargedAt: now,
        dischargeSummary: dischargeSummary.trim(),
        dischargedBy: req.user?.id || null,
      },
      { new: true }
    )
      .populate("patientId", "name patientCode")
      .populate("roomId", "roomNumber ward dailyRate");

    if (!admission) {
      throw new ApiError(404, "Active admission not found.");
    }

    const bedNum = admission.bedNumber || "B01";
    const room = await Room.findById(admission.roomId._id);
    if (room) {
      if (Array.isArray(room.beds) && room.beds.length > 0) {
        const bed = room.beds.find((b) => b.bedNumber === bedNum);
        if (bed) bed.status = "AVAILABLE";
        room.status = syncRoomStatusFromBeds(room.beds);
        await room.save();
      } else {
        room.status = "AVAILABLE";
        await room.save();
      }
    }

    const days = Math.max(
      1,
      Math.ceil((now - new Date(admission.admittedAt)) / (1000 * 60 * 60 * 24))
    );
    const estimatedRoomCharge = days * (admission.roomId?.dailyRate || 0);

    res.status(200).json({
      success: true,
      message: `Discharged ${admission.patientId?.name || "patient"} from Room ${admission.roomId?.roomNumber}.`,
      data: {
        ...admission.toObject(),
        stayDays: days,
        estimatedRoomCharge,
      },
    });
  } catch (err) {
    next(err);
  }
};

