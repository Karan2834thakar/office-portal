import mongoose from "mongoose";

const breakSchema = new mongoose.Schema(
  {
    startTime: { type: Date, required: true },
    endTime: { type: Date, default: null },
    minutes: { type: Number, default: 0 }
  },
  { _id: false }
);

const attendanceSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    date: { type: Date, required: true },
    loginTime: { type: Date, default: null },
    logoutTime: { type: Date, default: null },
    breaks: [breakSchema],
    totalHours: { type: Number, default: 0 },
    status: { type: String, enum: ["present", "absent", "half_day", "wfh"], default: "present" }
  },
  { timestamps: true }
);

attendanceSchema.index({ userId: 1, date: 1 }, { unique: true });

export const Attendance = mongoose.model("Attendance", attendanceSchema);
