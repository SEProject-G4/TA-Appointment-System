import { Injectable } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import type { Model } from "mongoose";
import { USER_MODEL } from "./user.schema.js";
import type { UserRecord } from "./user.schema.js";

@Injectable()
export class UsersService {
  constructor(@InjectModel(USER_MODEL) private readonly users: Model<UserRecord>) {}

  listLecturers() {
    return this.users.find({ role: "lecturer" }).exec();
  }

  async getSessionRole(userId: string): Promise<string> {
    const user = await this.users.findById(userId).select("role").lean().exec();
    if (!user) throw new Error("User not found");
    return user.role;
  }
}
