import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import {
  getRooms,
  createRoom,
  updateRoomStatus,
  deleteRoom,
  getAdmissions,
  admitPatient,
  dischargePatient,
} from "./admissionController.js";

export const admissionRouter = Router();

admissionRouter.use(authenticate);

// Rooms
admissionRouter.get(
  "/rooms",
  authorize("SUPER_ADMIN", "HOSPITAL_ADMIN", "RECEPTIONIST", "DOCTOR", "NURSE"),
  getRooms
);
admissionRouter.post(
  "/rooms",
  authorize("SUPER_ADMIN", "HOSPITAL_ADMIN", "RECEPTIONIST"),
  createRoom
);
admissionRouter.patch(
  "/rooms/:id/status",
  authorize("SUPER_ADMIN", "HOSPITAL_ADMIN", "RECEPTIONIST"),
  updateRoomStatus
);
admissionRouter.delete(
  "/rooms/:id",
  authorize("SUPER_ADMIN", "HOSPITAL_ADMIN", "RECEPTIONIST"),
  deleteRoom
);

// Admissions
admissionRouter.get(
  "/",
  authorize("SUPER_ADMIN", "HOSPITAL_ADMIN", "RECEPTIONIST", "DOCTOR", "NURSE"),
  getAdmissions
);
admissionRouter.post(
  "/admit",
  authorize("SUPER_ADMIN", "HOSPITAL_ADMIN", "RECEPTIONIST", "DOCTOR"),
  admitPatient
);
admissionRouter.post(
  "/:id/discharge",
  authorize("SUPER_ADMIN", "HOSPITAL_ADMIN", "RECEPTIONIST", "DOCTOR"),
  dischargePatient
);

export default admissionRouter;

