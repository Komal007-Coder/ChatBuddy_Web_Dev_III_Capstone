const express = require("express");
const {
  accessOrCreatePrivateChat,
  getUserChats,
  getChatById,
  createGroupChat,
  updateGroupChat,
  addGroupMembers,
  removeGroupMember,
} = require("../controllers/chatController");
const { protect } = require("../middleware/authMiddleware");
const { validateObjectIdParam } = require("../middleware/validateMiddleware");

const router = express.Router();

router.use(protect);

router.post("/", accessOrCreatePrivateChat);
router.get("/", getUserChats);
router.post("/group", createGroupChat);
router.get("/:chatId", validateObjectIdParam("chatId"), getChatById);
router.patch("/:chatId", validateObjectIdParam("chatId"), updateGroupChat);
router.post("/:chatId/members", validateObjectIdParam("chatId"), addGroupMembers);
router.delete(
  "/:chatId/members/:userId",
  validateObjectIdParam("chatId", "userId"),
  removeGroupMember
);

module.exports = router;
