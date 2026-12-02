const User = require("../models/User");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { isValidEmail } = require("../middleware/validateMiddleware");
const {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  hashToken,
  persistRefreshToken,
  getRefreshCookieOptions,
} = require("../services/tokenService");

/**
 * POST /api/auth/register
 */
const register = asyncHandler(async (req, res) => {
  const { name, email, password, profilePicture } = req.body;

  if (!name || typeof name !== "string" || name.trim().length < 2) {
    throw new ApiError(400, "Name must be at least 2 characters long.", "VALIDATION_ERROR");
  }

  if (!isValidEmail(email)) {
    throw new ApiError(400, "Please provide a valid email address.", "VALIDATION_ERROR");
  }

  if (!password || typeof password !== "string" || password.length < 6) {
    throw new ApiError(
      400,
      "Password must be at least 6 characters long.",
      "VALIDATION_ERROR"
    );
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    throw new ApiError(
      409,
      "An account with this email already exists.",
      "EMAIL_EXISTS"
    );
  }

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password,
    profilePicture: typeof profilePicture === "string" ? profilePicture.trim() : "",
    role: "user",
    isActive: true,
    lastSeen: new Date(),
  });

  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);
  await persistRefreshToken(user, refreshToken);

  res.cookie("refreshToken", refreshToken, getRefreshCookieOptions());

  res.status(201).json({
    success: true,
    message: "Account registered successfully.",
    user: user.toSafeObject(),
    accessToken,
    refreshToken,
  });
});

/**
 * POST /api/auth/login
 */
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!isValidEmail(email) || !password || typeof password !== "string") {
    throw new ApiError(
      400,
      "Please enter a valid email and password.",
      "VALIDATION_ERROR"
    );
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select(
    "+password +refreshTokens"
  );

  if (!user) {
    throw new ApiError(401, "Invalid email or password.", "INVALID_CREDENTIALS");
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new ApiError(401, "Invalid email or password.", "INVALID_CREDENTIALS");
  }

  if (!user.isActive) {
    throw new ApiError(
      403,
      "Your account has been deactivated. Contact an administrator.",
      "ACCOUNT_DEACTIVATED"
    );
  }

  user.lastSeen = new Date();

  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);
  await persistRefreshToken(user, refreshToken);

  res.cookie("refreshToken", refreshToken, getRefreshCookieOptions());

  res.status(200).json({
    success: true,
    message: "Logged in successfully.",
    user: user.toSafeObject(),
    accessToken,
    refreshToken,
  });
});

/**
 * POST /api/auth/refresh
 */
const refreshAccessToken = asyncHandler(async (req, res) => {
  const incomingToken = req.body?.refreshToken || req.cookies?.refreshToken;
  if (!incomingToken) {
    throw new ApiError(401, "Refresh token is required.", "NO_REFRESH_TOKEN");
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(incomingToken);
  } catch (err) {
    throw new ApiError(
      401,
      "Refresh token is invalid or expired. Please log in again.",
      "INVALID_REFRESH_TOKEN"
    );
  }

  const user = await User.findById(decoded.sub).select("+refreshTokens");
  if (!user) {
    throw new ApiError(401, "User account not found.", "USER_NOT_FOUND");
  }

  if (!user.isActive) {
    throw new ApiError(
      403,
      "Your account has been deactivated. Contact an administrator.",
      "ACCOUNT_DEACTIVATED"
    );
  }

  const incomingHash = hashToken(incomingToken);
  const now = new Date();
  const matchingEntry = (user.refreshTokens || []).find(
    (entry) => entry.tokenHash === incomingHash && entry.expiresAt > now
  );

  if (!matchingEntry) {
    throw new ApiError(
      401,
      "Refresh token has been revoked or expired.",
      "REVOKED_REFRESH_TOKEN"
    );
  }

  // Rotate refresh token: remove used token before persisting replacement
  user.refreshTokens = user.refreshTokens.filter(
    (entry) => entry.tokenHash !== incomingHash && entry.expiresAt > now
  );

  const newAccessToken = generateAccessToken(user);
  const newRefreshToken = generateRefreshToken(user);
  await persistRefreshToken(user, newRefreshToken);

  res.cookie("refreshToken", newRefreshToken, getRefreshCookieOptions());

  res.status(200).json({
    success: true,
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
    user: user.toSafeObject(),
  });
});

/**
 * POST /api/auth/logout
 */
const logout = asyncHandler(async (req, res) => {
  const incomingToken = req.body?.refreshToken || req.cookies?.refreshToken;

  if (incomingToken) {
    try {
      const decoded = verifyRefreshToken(incomingToken);
      const user = await User.findById(decoded.sub).select("+refreshTokens");
      if (user) {
        const incomingHash = hashToken(incomingToken);
        user.refreshTokens = (user.refreshTokens || []).filter(
          (entry) => entry.tokenHash !== incomingHash
        );
        user.lastSeen = new Date();
        await user.save({ validateBeforeSave: false });
      }
    } catch (_err) {
      // Token may already be expired; still clear cookie cleanly
    }
  }

  res.clearCookie("refreshToken", { path: "/api/auth" });

  res.status(200).json({
    success: true,
    message: "Logged out successfully.",
  });
});

/**
 * GET /api/auth/me
 */
const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    user: req.user.toSafeObject(),
  });
});

module.exports = {
  register,
  login,
  refreshAccessToken,
  logout,
  getMe,
};
