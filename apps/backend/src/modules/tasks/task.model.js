import mongoose from "mongoose";

const taskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: "Project", default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    status: { type: String, enum: ["todo", "in_progress", "blocked", "done"], default: "todo" },
    priority: { type: String, enum: ["low", "medium", "high", "critical"], default: "medium" },
    deadline: { type: Date, default: null },
    comments: [{ userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" }, body: String, at: Date }],
    attachments: [{ name: String, url: String }],
    tags: [{ type: String }]
  },
  { timestamps: true }
);

export const Task = mongoose.model("Task", taskSchema);
