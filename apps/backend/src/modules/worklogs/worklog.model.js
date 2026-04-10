import mongoose from "mongoose";

const worklogSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    taskId: { type: mongoose.Schema.Types.ObjectId, ref: "Task", default: null },
    date: { type: Date, required: true },
    hours: { type: Number, min: 0, max: 24, required: true },
    update: { type: String, required: true },
    managerReview: { type: String, default: "" },
    status: { type: String, enum: ["submitted", "reviewed"], default: "submitted" }
  },
  { timestamps: true }
);

export const Worklog = mongoose.model("Worklog", worklogSchema);
