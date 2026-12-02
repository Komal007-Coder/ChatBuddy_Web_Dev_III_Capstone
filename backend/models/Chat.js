const mongoose = require("mongoose");

const chatSchema = new mongoose.Schema(
  {
    chatType: {
      type: String,
      enum: ["private", "group"],
      required: true,
      default: "private",
    },
    chatName: {
      type: String,
      trim: true,
      maxlength: [80, "Chat name cannot exceed 80 characters"],
      default: "",
    },
    groupPicture: {
      type: String,
      trim: true,
      default: "",
    },
    groupDescription: {
      type: String,
      trim: true,
      maxlength: [250, "Group description cannot exceed 250 characters"],
      default: "",
    },
    participants: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
    ],
    groupAdmin: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    lastMessage: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Message",
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

chatSchema.index({ participants: 1, updatedAt: -1 });
chatSchema.index({ chatType: 1, participants: 1 });

chatSchema.methods.isParticipant = function isParticipant(userId) {
  const idStr = userId.toString();
  return this.participants.some((p) => {
    const pid = p._id ? p._id.toString() : p.toString();
    return pid === idStr;
  });
};

chatSchema.methods.isAdmin = function isAdmin(userId) {
  const idStr = userId.toString();
  return this.groupAdmin.some((a) => {
    const aid = a._id ? a._id.toString() : a.toString();
    return aid === idStr;
  });
};

module.exports = mongoose.model("Chat", chatSchema);
