const mongoose = require("mongoose");
const ApiError = require("../utils/ApiError");

const validateObjectIdParam = (...paramNames) => {
  return (req, _res, next) => {
    for (const param of paramNames) {
      const value = req.params[param];
      if (value && !mongoose.Types.ObjectId.isValid(value)) {
        return next(
          new ApiError(400, `Invalid identifier provided for ${param}.`, "INVALID_ID")
        );
      }
    }
    return next();
  };
};

const isValidEmail = (email) => {
  return typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
};

const escapeRegex = (str) => {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

module.exports = {
  validateObjectIdParam,
  isValidEmail,
  escapeRegex,
};
