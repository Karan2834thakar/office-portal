import mongoose from "mongoose";

const projectSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, trim: true },
    description: { type: String, default: "" },
    clientId: { type: mongoose.Schema.Types.ObjectId, ref: "Client", default: null },
    managerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    teamMembers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    status: { type: String, enum: ["planned", "active", "on_hold", "completed"], default: "planned" },
    progress: { type: Number, min: 0, max: 100, default: 0 },
    startDate: { type: Date, default: null },
    endDate: { type: Date, default: null }
  },
  { timestamps: true }
);

export const Project = mongoose.model("Project", projectSchema);
