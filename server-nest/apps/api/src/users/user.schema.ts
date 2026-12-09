import { Schema } from "mongoose";

export const USER_MODEL = "User";

export interface UserRecord {
  role: string;
  name: string;
  email: string;
  displayName?: string;
  profilePicture: string;
  firstLogin: boolean;
  createdAt: Date;
}

// Reads retain legacy fields and defaults while Express still owns user writes.
export const UserSchema = new Schema<UserRecord>(
  {
    role: String,
    name: String,
    email: String,
    displayName: String,
    profilePicture: { type: String, default: "https://www.gravatar.com/avatar?d=mp" },
    firstLogin: { type: Boolean, default: true },
    createdAt: { type: Date, default: Date.now },
  },
  { collection: "users", strict: false },
);
