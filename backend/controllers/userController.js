const User = require("../models/User");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { escapeRegex } = require("../middleware/validateMiddleware");
const { USER_PUBLIC_FIELDS } = require("../services/chatService");

/**
 * GET /api/users
 */
const getUsers = asyncHandler(async (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 100);

  const users = await User.find({
    _id: { $ne: req.user._id },
    isActive: true,
  })
    .select(USER_PUBLIC_FIELDS)
    .sort({ name: 1 })
    .limit(limit)
    .lean();

  res.status(200).json({
    success: true,
    users,
  });
});

/**
 * GET /api/users/search?q=
 */
const searchUsers = asyncHandler(async (req, res) => {
  const queryText = (req.query.q || "").trim();

  if (!queryText) {
    const users = await User.find({
      _id: { $ne: req.user._id },
      isActive: true,
    })
      .select(USER_PUBLIC_FIELDS)
      .sort({ name: 1 })
      .limit(20)
      .lean();

    return res.status(200).json({
      success: true,
      users,
    });
  }

  const regex = new RegExp(escapeRegex(queryText), "i");
  const users = await User.find({
    _id: { $ne: req.user._id },
    isActive: true,
    $or: [{ name: regex }, { email: regex }],
  })
    .select(USER_PUBLIC_FIELDS)
    .sort({ name: 1 })
    .limit(25)
    .lean();

  res.status(200).json({
    success: true,
    users,
  });
});

/**
 * GET /api/users/:id
 */
const getUserById = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).select(USER_PUBLIC_FIELDS).lean();
  if (!user) {
    throw new ApiError(404, "User not found.", "USER_NOT_FOUND");
  }

  res.status(200).json({
    success: true,
    user,
  });
});

/**
 * PATCH /api/users/profile
 */
const updateProfile = asyncHandler(async (req, res) => {
  const { name, about, profilePicture } = req.body;
  const user = await User.findById(req.user._id);

  if (!user) {
    throw new ApiError(404, "User not found.", "USER_NOT_FOUND");
  }

  if (name !== undefined) {
    if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 60) {
      throw new ApiError(
        400,
        "Name must be between 2 and 60 characters.",
        "VALIDATION_ERROR"
      );
    }
    user.name = name.trim();
  }

  if (about !== undefined) {
    if (typeof about !== "string" || about.trim().length > 140) {
      throw new ApiError(
        400,
        "About status cannot exceed 140 characters.",
        "VALIDATION_ERROR"
      );
    }
    user.about = about.trim();
  }

  if (profilePicture !== undefined) {
    if (typeof profilePicture !== "string" || profilePicture.length > 1000000) {
      throw new ApiError(
        400,
        "Invalid profile picture format or size exceeds limit.",
        "VALIDATION_ERROR"
      );
    }
    user.profilePicture = profilePicture.trim();
  }

  await user.save();

  res.status(200).json({
    success: true,
    message: "Profile updated successfully.",
    user: user.toSafeObject(),
  });
});

module.exports = {
  getUsers,
  searchUsers,
  getUserById,
  updateProfile,
};
