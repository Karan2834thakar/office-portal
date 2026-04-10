import mongoose from "mongoose";

const calendarEventSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    description: { type: String, default: "" },
    type: { type: String, enum: ["task_deadline", "meeting", "leave", "general"], default: "general" },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, default: null },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: "Project", default: null }
  },
  { timestamps: true }
);

export const CalendarEvent = mongoose.model("CalendarEvent", calendarEventSchema);
