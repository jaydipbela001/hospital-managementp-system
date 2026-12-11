import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import {
  getBills,
  createBill,
  updateBillStatus,
} from "./billingController.js";

export const billingRouter = Router();

billingRouter.use(authenticate);

billingRouter.get(
  "/",
  authorize("PHARMACIST", "SUPER_ADMIN", "HOSPITAL_ADMIN", "RECEPTIONIST", "PATIENT"),
  getBills
);

billingRouter.post(
  "/",
  authorize("PHARMACIST", "SUPER_ADMIN", "HOSPITAL_ADMIN"),
  createBill
);

billingRouter.patch(
  "/:id/status",
  authorize("PHARMACIST", "SUPER_ADMIN", "HOSPITAL_ADMIN"),
  updateBillStatus
);

export default billingRouter;

