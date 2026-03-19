import mongoose, { Schema, Document, Model } from "mongoose";

export type ChatStatus = "pending" | "active" | "blocked" | "archived";

export interface IMessage {
  senderId: mongoose.Types.ObjectId;
  content: string;
  messageType: "text" | "image" | "file";
  mediaUrl?: string;
  readBy: mongoose.Types.ObjectId[];
  readAt?: Date;
  isDeleted: boolean;
  deletedFor: mongoose.Types.ObjectId[];
  createdAt: Date;
}

export interface IChat extends Document {
  itemId: mongoose.Types.ObjectId;
  collegeId: mongoose.Types.ObjectId; // For filtering by college
  initiatorId: mongoose.Types.ObjectId; // User who initiated the chat
  participantIds: mongoose.Types.ObjectId[]; // Both users (initiator + accepter)
  status: ChatStatus;

  // Request/Accept flow
  requestMessage?: string;
  requestedAt: Date;
  acceptedAt?: Date;
  rejectedAt?: Date;
  rejectedReason?: string;
  acceptedBy?: mongoose.Types.ObjectId;

  // Messages
  messages: IMessage[];
  lastMessage?: {
    content: string;
    senderId: mongoose.Types.ObjectId;
    sentAt: Date;
    isRead: boolean;
  };

  // Unread counts per user
  unreadCount: Map<string, number>;

  // Blocking
  blockedBy?: mongoose.Types.ObjectId;
  blockedAt?: Date;

  // Archival
  archivedBy: mongoose.Types.ObjectId[]; // Users who archived this chat

  // Metadata
  lastActivityAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface IChatMethods {
  sendMessage(
    senderId: string,
    content: string,
    messageType?: "text" | "image" | "file",
    mediaUrl?: string,
  ): Promise<IMessage>;
  markAsRead(userId: string): Promise<void>;
  deleteForUser(userId: string): Promise<void>;
  acceptChat(userId: string): Promise<IChat>;
  rejectChat(userId: string, reason?: string): Promise<IChat>;
  blockUser(userId: string): Promise<IChat>;
  unblockUser(userId: string): Promise<IChat>;
  archiveForUser(userId: string): Promise<IChat>;
}

export interface IChatModel extends Model<IChat, {}, IChatMethods> {
  getOrCreateRequest(
    itemId: string,
    initiatorId: string,
    otherUserId: string,
    requestMessage?: string,
  ): Promise<IChat>;
  getPendingRequests(userId: string): Promise<IChat[]>;
  getActiveChats(userId: string): Promise<IChat[]>;
  getChatBetweenUsers(
    itemId: string,
    userId1: string,
    userId2: string,
  ): Promise<IChat | null>;
}

const messageSchema = new Schema<IMessage>(
  {
    senderId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    content: { type: String, required: true, trim: true },
    messageType: {
      type: String,
      enum: ["text", "image", "file"],
      default: "text",
    },
    mediaUrl: { type: String },
    readBy: [{ type: Schema.Types.ObjectId, ref: "User" }],
    readAt: { type: Date },
    isDeleted: { type: Boolean, default: false },
    deletedFor: [{ type: Schema.Types.ObjectId, ref: "User" }],
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const chatSchema = new Schema<IChat, IChatModel, IChatMethods>(
  {
    itemId: {
      type: Schema.Types.ObjectId,
      ref: "LostItem",
      required: true,
      index: true,
    },
    collegeId: {
      type: Schema.Types.ObjectId,
      ref: "College",
      required: true,
      index: true,
    },
    initiatorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    participantIds: [
      {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
    ],
    status: {
      type: String,
      enum: ["pending", "active", "blocked", "archived"],
      default: "pending",
      index: true,
    },

    // Request flow
    requestMessage: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    requestedAt: {
      type: Date,
      default: Date.now,
    },
    acceptedAt: Date,
    rejectedAt: Date,
    rejectedReason: String,
    acceptedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },

    // Messages
    messages: [messageSchema],
    lastMessage: {
      content: String,
      senderId: { type: Schema.Types.ObjectId, ref: "User" },
      sentAt: Date,
      isRead: { type: Boolean, default: false },
    },

    // Unread counts
    unreadCount: { type: Map, of: Number, default: {} },

    // Blocking
    blockedBy: { type: Schema.Types.ObjectId, ref: "User" },
    blockedAt: Date,

    // Archival
    archivedBy: [
      {
        type: Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    lastActivityAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true },
);

// Indexes
chatSchema.index({ participantIds: 1, status: 1, lastActivityAt: -1 });
chatSchema.index({ itemId: 1, participantIds: 1 }, { unique: true });
chatSchema.index({ status: 1, requestedAt: 1 }); // For pending requests
chatSchema.index({ "messages.createdAt": 1 });

// Methods
chatSchema.methods.sendMessage = async function (
  senderId: string,
  content: string,
  messageType: "text" | "image" | "file" = "text",
  mediaUrl?: string,
): Promise<IMessage> {
  // Check if chat is active
  if (this.status !== "active") {
    throw new Error("Cannot send messages in a non-active chat");
  }

  // Check if sender is blocked
  if (this.blockedBy) {
    const senderObjId = new mongoose.Types.ObjectId(senderId);
    if (this.blockedBy.equals(senderObjId)) {
      throw new Error("You have blocked this user");
    } else {
      throw new Error("You are blocked by this user");
    }
  }

  const message: IMessage = {
    senderId: new mongoose.Types.ObjectId(senderId),
    content,
    messageType,
    mediaUrl,
    readBy: [new mongoose.Types.ObjectId(senderId)],
    createdAt: new Date(),
    isDeleted: false,
    deletedFor: [],
  };

  this.messages.push(message);

  // Update last message
  this.lastMessage = {
    content,
    senderId: new mongoose.Types.ObjectId(senderId),
    sentAt: new Date(),
    isRead: false,
  };

  // Update unread count for other participants
  this.participantIds.forEach((participantId: mongoose.Types.ObjectId) => {
    if (participantId.toString() !== senderId) {
      const currentCount = this.unreadCount.get(participantId.toString()) || 0;
      this.unreadCount.set(participantId.toString(), currentCount + 1);
    }
  });

  this.lastActivityAt = new Date();
  await this.save();
  return message;
};

chatSchema.methods.markAsRead = async function (userId: string): Promise<void> {
  const userObjId = new mongoose.Types.ObjectId(userId);
  this.unreadCount.set(userId, 0);

  // Mark messages as read
  const now = new Date();
  this.messages.forEach((msg: IMessage) => {
    if (!msg.readBy.some((id) => id.equals(userObjId))) {
      msg.readBy.push(userObjId);
      msg.readAt = now;
    }
  });

  if (this.lastMessage && !this.lastMessage.senderId.equals(userObjId)) {
    this.lastMessage.isRead = true;
  }

  await this.save();
};

chatSchema.methods.deleteForUser = async function (
  userId: string,
): Promise<void> {
  const userObjId = new mongoose.Types.ObjectId(userId);

  this.messages.forEach((msg: IMessage) => {
    if (!msg.deletedFor.some((id) => id.equals(userObjId))) {
      msg.deletedFor.push(userObjId);
    }
  });

  // If all messages are deleted for this user, archive the chat
  const allDeleted = this.messages.every((msg) =>
    msg.deletedFor.some((id) => id.equals(userObjId)),
  );

  if (allDeleted && !this.archivedBy.some((id) => id.equals(userObjId))) {
    this.archivedBy.push(userObjId);
  }

  await this.save();
};

chatSchema.methods.acceptChat = async function (
  userId: string,
): Promise<IChat> {
  const userObjId = new mongoose.Types.ObjectId(userId);

  // Only the non-initiator can accept
  if (this.initiatorId.equals(userObjId)) {
    throw new Error("You cannot accept your own chat request");
  }

  if (this.status !== "pending") {
    throw new Error("Chat is not in pending state");
  }

  this.status = "active";
  this.acceptedAt = new Date();
  this.acceptedBy = userObjId;

  // Add system message about chat acceptance
  const systemMessage: IMessage = {
    senderId: userObjId,
    content: "Chat request accepted",
    messageType: "text",
    readBy: [userObjId],
    createdAt: new Date(),
    isDeleted: false,
    deletedFor: [],
  };

  this.messages.push(systemMessage);
  this.lastActivityAt = new Date();

  return this.save();
};

chatSchema.methods.rejectChat = async function (
  userId: string,
  reason?: string,
): Promise<IChat> {
  const userObjId = new mongoose.Types.ObjectId(userId);

  if (this.initiatorId.equals(userObjId)) {
    throw new Error("You cannot reject your own chat request");
  }

  if (this.status !== "pending") {
    throw new Error("Chat is not in pending state");
  }

  this.status = "archived"; // Rejected chats are archived
  this.rejectedAt = new Date();
  this.rejectedReason = reason;

  return this.save();
};

chatSchema.methods.blockUser = async function (userId: string): Promise<IChat> {
  const userObjId = new mongoose.Types.ObjectId(userId);

  if (!this.participantIds.some((id) => id.equals(userObjId))) {
    throw new Error("User is not a participant in this chat");
  }

  this.blockedBy = userObjId;
  this.blockedAt = new Date();
  this.status = "blocked";

  return this.save();
};

chatSchema.methods.unblockUser = async function (
  userId: string,
): Promise<IChat> {
  const userObjId = new mongoose.Types.ObjectId(userId);

  if (!this.blockedBy || !this.blockedBy.equals(userObjId)) {
    throw new Error("Chat is not blocked by this user");
  }

  this.blockedBy = undefined;
  this.blockedAt = undefined;
  this.status = "active";

  return this.save();
};

chatSchema.methods.archiveForUser = async function (
  userId: string,
): Promise<IChat> {
  const userObjId = new mongoose.Types.ObjectId(userId);

  if (!this.archivedBy.some((id) => id.equals(userObjId))) {
    this.archivedBy.push(userObjId);
  }

  // Check if both users have archived
  const bothArchived = this.participantIds.every((participantId) =>
    this.archivedBy.some((id) => id.equals(participantId)),
  );

  if (bothArchived) {
    this.status = "archived";
  }

  return this.save();
};

// Statics
chatSchema.statics.getOrCreateRequest = async function (
  itemId: string,
  initiatorId: string,
  otherUserId: string,
  requestMessage?: string,
): Promise<IChat> {
  const initiatorObjId = new mongoose.Types.ObjectId(initiatorId);
  const otherUserObjId = new mongoose.Types.ObjectId(otherUserId);
  const itemObjId = new mongoose.Types.ObjectId(itemId);

  // Check if chat already exists
  let chat = await this.findOne({
    itemId: itemObjId,
    participantIds: { $all: [initiatorObjId, otherUserObjId] },
  });

  if (!chat) {
    // Get item to get collegeId
    const LostItem = mongoose.model("LostItem");
    const item = await LostItem.findById(itemObjId).select("collegeId");

    if (!item) {
      throw new Error("Item not found");
    }

    // Create new chat request
    chat = await this.create({
      itemId: itemObjId,
      collegeId: item.collegeId,
      initiatorId: initiatorObjId,
      participantIds: [initiatorObjId, otherUserObjId],
      status: "pending",
      requestMessage,
      requestedAt: new Date(),
      unreadCount: new Map([[otherUserId, 1]]), // Notification for other user
    });

    // Add system message
    const systemMessage: IMessage = {
      senderId: initiatorObjId,
      content: requestMessage || "Chat request sent",
      messageType: "text",
      readBy: [initiatorObjId],
      createdAt: new Date(),
      isDeleted: false,
      deletedFor: [],
    };

    chat.messages.push(systemMessage);
    chat.lastMessage = {
      content: requestMessage || "Chat request sent",
      senderId: initiatorObjId,
      sentAt: new Date(),
      isRead: false,
    };

    await chat.save();
  }

  return chat;
};

chatSchema.statics.getPendingRequests = async function (
  userId: string,
): Promise<IChat[]> {
  const userObjId = new mongoose.Types.ObjectId(userId);

  return this.find({
    participantIds: userObjId,
    initiatorId: { $ne: userObjId }, // Not initiated by this user
    status: "pending",
    rejectedAt: null,
  })
    .sort({ requestedAt: -1 })
    .populate("initiatorId", "name avatar")
    .populate("itemId", "itemName images")
    .exec();
};

chatSchema.statics.getActiveChats = async function (
  userId: string,
): Promise<IChat[]> {
  const userObjId = new mongoose.Types.ObjectId(userId);

  return this.find({
    participantIds: userObjId,
    status: "active",
    archivedBy: { $ne: userObjId }, // Not archived by this user
  })
    .sort({ lastActivityAt: -1 })
    .populate("participantIds", "name avatar")
    .populate("itemId", "itemName images")
    .exec();
};

chatSchema.statics.getChatBetweenUsers = async function (
  itemId: string,
  userId1: string,
  userId2: string,
): Promise<IChat | null> {
  return this.findOne({
    itemId: new mongoose.Types.ObjectId(itemId),
    participantIds: {
      $all: [
        new mongoose.Types.ObjectId(userId1),
        new mongoose.Types.ObjectId(userId2),
      ],
    },
  });
};

// Pre-save middleware to validate participants
chatSchema.pre("save", function (this: IChat) {
  // Ensure exactly 2 participants
  if (this.participantIds.length !== 2) {
    throw new Error("Chat must have exactly 2 participants");
  }

  // Ensure initiator is one of the participants
  if (!this.participantIds.some((id) => id.equals(this.initiatorId))) {
    throw new Error("Initiator must be a participant");
  }
});

const Chat = mongoose.model<IChat, IChatModel>("Chat", chatSchema);
export default Chat;
