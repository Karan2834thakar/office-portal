import mongoose from "mongoose";

const clientSchema = new mongoose.Schema(
  {
    companyName: { type: String, required: true, trim: true },
    contactPerson: { type: String, default: "" },
    email: { type: String, default: "" },
    phone: { type: String, default: "" },
    stage: { type: String, enum: ["lead", "qualified", "converted", "lost"], default: "lead" },
    source: { type: String, default: "" },
    notes: [{ body: String, createdAt: { type: Date, default: Date.now } }],
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null }
  },
  { timestamps: true }
);

export const Client = mongoose.model("Client", clientSchema);
