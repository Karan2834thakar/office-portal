import { DEFAULT_ROLES } from "../modules/roles/permissions.js";
import { Role } from "../modules/roles/role.model.js";
import { User } from "../modules/users/user.model.js";
import { env } from "./env.js";

export const seedDefaultRoles = async () => {
  if (env.dbProvider !== "mongo") return;
  const entries = Object.entries(DEFAULT_ROLES);
  await Promise.all(
    entries.map(([name, permissions]) =>
      Role.findOneAndUpdate(
        { name },
        { $set: { name, description: `${name} system role`, permissions } },
        { upsert: true, new: true }
      )
    )
  );
};

export const seedMasterAdmin = async () => {
  if (env.dbProvider !== "mongo") return;
  const existing = await User.findOne({ email: "master.admin@office.local" });
  if (existing) return;
  const role = await Role.findOne({ name: "master_admin" });
  if (!role) return;
  await User.create({
    firstName: "Master",
    lastName: "Admin",
    email: "master.admin@office.local",
    password: "ChangeMeNow123!",
    roleId: role._id,
    department: "Administration",
    designation: "Master Admin"
  });
};
