const express = require("express");
const {
  getUsers,
  searchUsers,
  getUserById,
  updateProfile,
} = require("../controllers/userController");
const { protect } = require("../middleware/authMiddleware");
const { validateObjectIdParam } = require("../middleware/validateMiddleware");

const router = express.Router();

router.use(protect);

router.get("/", getUsers);
router.get("/search", searchUsers);
router.patch("/profile", updateProfile);
router.get("/:id", validateObjectIdParam("id"), getUserById);

module.exports = router;
