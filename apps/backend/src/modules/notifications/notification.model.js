import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true },
    body: { type: String, required: true },
    type: { type: String, default: "general" },
    isRead: { type: Boolean, default: false },
    link: { type: String, default: "" }
  },
  { timestamps: true }
);

export const Notification = mongoose.model("Notification", notificationSchema);
