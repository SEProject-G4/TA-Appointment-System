import type { CanActivate, ExecutionContext } from "@nestjs/common";
import { ForbiddenException, Injectable, InternalServerErrorException, Logger, UnauthorizedException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request } from "express";
import { UsersService } from "../users/users.service.js";

export const RequireRoles = Reflector.createDecorator<readonly string[]>();

@Injectable()
export class SessionRolesGuard implements CanActivate {
  private readonly logger = new Logger(SessionRolesGuard.name);

  constructor(private readonly reflector: Reflector, private readonly users: UsersService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const roles = this.reflector.getAllAndOverride(RequireRoles, [context.getHandler(), context.getClass()]);
    if (!roles?.length) return true;

    const request = context.switchToHttp().getRequest<Request>();
    const userId = request.session?.userId;
    if (!userId) throw new UnauthorizedException({ error: "Not authorized, no session" });

    const role = await this.loadRole(userId);
    if (!roles.includes(role)) {
      throw new ForbiddenException({
        message: "Forbidden: You do not have the required role",
        required: roles,
        current: role,
      });
    }

    return true;
  }

  private async loadRole(userId: string): Promise<string> {
    try {
      return await this.users.getSessionRole(userId);
    } catch (error) {
      this.logger.error("Could not load the session user", error);
      throw new InternalServerErrorException({ error: "Authentication failed" });
    }
  }
}
