const express = require("express");
const {
  getDashboardStats,
  getAllUsers,
  updateUserStatus,
  deleteUser,
} = require("../controllers/adminController");
const { protect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");
const { validateObjectIdParam } = require("../middleware/validateMiddleware");

const router = express.Router();

router.use(protect, authorizeRoles("admin"));

router.get("/dashboard", getDashboardStats);
router.get("/users", getAllUsers);
router.patch(
  "/users/:userId/status",
  validateObjectIdParam("userId"),
  updateUserStatus
);
router.delete("/users/:userId", validateObjectIdParam("userId"), deleteUser);

module.exports = router;
