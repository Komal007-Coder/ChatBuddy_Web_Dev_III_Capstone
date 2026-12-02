const ApiError = require("../utils/ApiError");

const authorizeRoles = (...allowedRoles) => {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, "Authentication required.", "NO_TOKEN"));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ApiError(
          403,
          "Access denied. You do not have permission to perform this action.",
          "FORBIDDEN"
        )
      );
    }

    return next();
  };
};

module.exports = { authorizeRoles };
