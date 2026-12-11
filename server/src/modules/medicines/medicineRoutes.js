import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import {
  getMedicines,
  createMedicine,
  bulkImportMedicines,
  updateMedicineStock,
} from "./medicineController.js";

export const medicineRouter = Router();

medicineRouter.use(authenticate);

medicineRouter.get(
  "/",
  authorize("PHARMACIST", "DOCTOR", "SUPER_ADMIN", "HOSPITAL_ADMIN"),
  getMedicines
);

medicineRouter.post(
  "/",
  authorize("PHARMACIST", "SUPER_ADMIN", "HOSPITAL_ADMIN"),
  createMedicine
);

medicineRouter.post(
  "/bulk-import",
  authorize("PHARMACIST", "SUPER_ADMIN", "HOSPITAL_ADMIN"),
  bulkImportMedicines
);

medicineRouter.patch(
  "/:id/stock",
  authorize("PHARMACIST", "SUPER_ADMIN", "HOSPITAL_ADMIN"),
  updateMedicineStock
);

export default medicineRouter;

