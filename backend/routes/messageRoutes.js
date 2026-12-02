const express = require("express");
const {
  sendMessage,
  getMessages,
  markMessageSeen,
  toggleStarMessage,
  getStarredMessages,
  searchMessagesInChat,
} = require("../controllers/messageController");
const { protect } = require("../middleware/authMiddleware");
const { validateObjectIdParam } = require("../middleware/validateMiddleware");

const router = express.Router();

router.use(protect);

router.post("/", sendMessage);
router.get("/starred", getStarredMessages);
router.get(
  "/search/:chatId",
  validateObjectIdParam("chatId"),
  searchMessagesInChat
);
router.get("/:chatId", validateObjectIdParam("chatId"), getMessages);
router.patch(
  "/:messageId/seen",
  validateObjectIdParam("messageId"),
  markMessageSeen
);
router.patch(
  "/:messageId/star",
  validateObjectIdParam("messageId"),
  toggleStarMessage
);

module.exports = router;
