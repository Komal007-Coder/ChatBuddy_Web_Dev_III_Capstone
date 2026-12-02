require("dotenv").config();
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const User = require("../models/User");
const Chat = require("../models/Chat");
const Message = require("../models/Message");

const seed = async () => {
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || "").trim().toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  const userPassword = process.env.SEED_USER_PASSWORD;

  if (!adminEmail || !adminPassword || !userPassword) {
    console.error(
      "Missing SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD, or SEED_USER_PASSWORD in backend/.env."
    );
    process.exit(1);
  }

  await connectDB();

  const sampleAccounts = [
    {
      name: "Admin Coordinator",
      email: adminEmail,
      password: adminPassword,
      role: "admin",
      about: "ChatBuddy Platform Administrator",
      isActive: true,
    },
    {
      name: "Aarav Sharma",
      email: "aarav@chatbuddy.dev",
      password: userPassword,
      role: "user",
      about: "Building MERN apps and sipping chai.",
      isActive: true,
    },
    {
      name: "Priya Verma",
      email: "priya@chatbuddy.dev",
      password: userPassword,
      role: "user",
      about: "UI/UX enthusiast | Available",
      isActive: true,
    },
    {
      name: "Rohan Mehta",
      email: "rohan@chatbuddy.dev",
      password: userPassword,
      role: "user",
      about: "Final year B.Tech CSE",
      isActive: true,
    },
  ];

  const createdOrExisting = [];

  for (const acc of sampleAccounts) {
    let user = await User.findOne({ email: acc.email });
    if (!user) {
      user = await User.create(acc);
      console.log(`Created ${acc.role}: ${acc.email}`);
    } else {
      console.log(`Already exists (${acc.role}): ${acc.email}`);
    }
    createdOrExisting.push(user);
  }

  // Create a sample 1-to-1 chat and a sample group chat if none exist yet
  const [, aarav, priya, rohan] = createdOrExisting;

  if (aarav && priya) {
    let privateChat = await Chat.findOne({
      chatType: "private",
      participants: { $all: [aarav._id, priya._id], $size: 2 },
    });

    if (!privateChat) {
      privateChat = await Chat.create({
        chatType: "private",
        participants: [aarav._id, priya._id],
      });

      const msg1 = await Message.create({
        chatId: privateChat._id,
        sender: aarav._id,
        content: "Hey Priya! Welcome to ChatBuddy.",
        deliveredTo: [priya._id],
        seenBy: [aarav._id, priya._id],
      });

      const msg2 = await Message.create({
        chatId: privateChat._id,
        sender: priya._id,
        content: "Thanks Aarav! The real-time Socket.IO messaging looks super smooth.",
        deliveredTo: [aarav._id],
        seenBy: [priya._id],
        starredBy: [aarav._id],
      });

      privateChat.lastMessage = msg2._id;
      await privateChat.save();
      console.log("Created sample 1-to-1 chat between Aarav and Priya.");
    }
  }

  if (aarav && priya && rohan) {
    const existingGroup = await Chat.findOne({
      chatType: "group",
      chatName: "B.Tech Project Squad",
    });

    if (!existingGroup) {
      const group = await Chat.create({
        chatType: "group",
        chatName: "B.Tech Project Squad",
        groupDescription: "Final year MERN stack collaboration room",
        participants: [aarav._id, priya._id, rohan._id],
        groupAdmin: [aarav._id],
      });

      const sysMsg = await Message.create({
        chatId: group._id,
        sender: aarav._id,
        content: 'Aarav Sharma created group "B.Tech Project Squad"',
        messageType: "system",
        deliveredTo: [priya._id, rohan._id],
        seenBy: [aarav._id],
      });

      const groupMsg = await Message.create({
        chatId: group._id,
        sender: rohan._id,
        content: "Team, let us test read receipts, starred messages, and search today!",
        deliveredTo: [aarav._id, priya._id],
        seenBy: [rohan._id],
      });

      group.lastMessage = groupMsg._id;
      await group.save();
      console.log('Created sample group chat: "B.Tech Project Squad".');
    }
  }

  console.log("Database seed completed successfully.");
  await mongoose.disconnect();
  process.exit(0);
};

seed().catch((err) => {
  console.error("Seed error:", err);
  process.exit(1);
});
