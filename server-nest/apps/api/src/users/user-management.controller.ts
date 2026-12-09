import { Controller, Get, InternalServerErrorException, Logger } from "@nestjs/common";
import { RequireRoles } from "../auth/session-roles.guard.js";
import { UsersService } from "./users.service.js";

@Controller("user-management")
export class UserManagementController {
  private readonly logger = new Logger(UserManagementController.name);

  constructor(private readonly users: UsersService) {}

  @Get("lecturers")
  @RequireRoles(["admin"])
  async listLecturers() {
    try {
      return await this.users.listLecturers();
    } catch (error) {
      this.logger.error("Could not list lecturers", error);
      throw new InternalServerErrorException({ message: "Internal server error" });
    }
  }
}
