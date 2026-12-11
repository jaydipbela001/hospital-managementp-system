import { Router } from "express";
import { authRouter } from "../modules/auth/authRoutes.js";
import { staffRouter } from "../modules/staff/staffRoutes.js";
import { patientRouter } from "../modules/patients/patientRoutes.js";
import { appointmentRouter } from "../modules/appointments/appointmentRoutes.js";
import { departmentRouter } from "../modules/departments/departmentRoutes.js";
import { medicineRouter } from "../modules/medicines/medicineRoutes.js";
import { billingRouter } from "../modules/billing/billingRoutes.js";
import { admissionRouter } from "../modules/admissions/admissionRoutes.js";

export const apiRouter = Router();

apiRouter.use("/auth", authRouter);
apiRouter.use("/staff", staffRouter);
apiRouter.use("/patients", patientRouter);
apiRouter.use("/appointments", appointmentRouter);
apiRouter.use("/departments", departmentRouter);
apiRouter.use("/medicines", medicineRouter);
apiRouter.use("/billing", billingRouter);
apiRouter.use("/admissions", admissionRouter);

apiRouter.get("/", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "HMS Core API (Patient, Doctor, Receptionist) running",
  });
});

export default apiRouter;
