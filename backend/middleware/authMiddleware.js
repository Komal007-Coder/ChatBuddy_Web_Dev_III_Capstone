const User = require("../models/User");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { verifyAccessToken } = require("../services/tokenService");

const protect = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new ApiError(401, "Authentication required. Please log in.", "NO_TOKEN");
  }

  const token = authHeader.split(" ")[1];
  if (!token) {
    throw new ApiError(401, "Authentication token is missing.", "NO_TOKEN");
  }

  let decoded;
  try {
    decoded = verifyAccessToken(token);
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      throw new ApiError(401, "Access token has expired.", "TOKEN_EXPIRED");
    }
    throw new ApiError(401, "Invalid authentication token.", "INVALID_TOKEN");
  }

  const user = await User.findById(decoded.sub);
  if (!user) {
    throw new ApiError(401, "User account no longer exists.", "USER_NOT_FOUND");
  }

  if (!user.isActive) {
    throw new ApiError(
      403,
      "Your account has been deactivated. Contact an administrator.",
      "ACCOUNT_DEACTIVATED"
    );
  }

  req.user = user;
  next();
});

module.exports = { protect };
