import { ApiError } from "../utils/ApiError.js";

export function errorHandler(err, req, res, _next) {
  // Log full technical details server-side only
  console.error("[API Error]", {
    method: req.method,
    path: req.originalUrl,
    name: err?.name,
    code: err?.code,
    message: err?.message,
    stack: err?.stack,
  });

  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.errors && err.errors.length > 0 && { errors: err.errors }),
    });
  }

  if (err?.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: "Invalid identifier provided. Please check your request and try again.",
    });
  }

  if (err?.name === "ValidationError") {
    return res.status(422).json({
      success: false,
      message: "Invalid data provided. Please check all required fields and try again.",
    });
  }

  if (err?.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "A record with these details already exists.",
    });
  }

  if (err?.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({
      success: false,
      message: "Uploaded file is too large. Maximum allowed size is 5 MB.",
    });
  }

  if (err?.name === "JsonWebTokenError" || err?.name === "TokenExpiredError") {
    return res.status(401).json({
      success: false,
      message: "Your session has expired. Please sign in again.",
    });
  }

  return res.status(500).json({
    success: false,
    message: "Something went wrong. Please try again later.",
  });
}
