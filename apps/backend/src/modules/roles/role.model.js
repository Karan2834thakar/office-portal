import mongoose from "mongoose";
import { FLAT_PERMISSIONS } from "./permissions.js";

const roleSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    description: { type: String, default: "" },
    permissions: [{ type: String, enum: FLAT_PERMISSIONS }]
  },
  { timestamps: true }
);

export const Role = mongoose.model("Role", roleSchema);
