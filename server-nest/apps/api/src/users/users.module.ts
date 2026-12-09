import { Module } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";
import { USER_MODEL, UserSchema } from "./user.schema.js";
import { UserManagementController } from "./user-management.controller.js";
import { UsersService } from "./users.service.js";

@Module({
  imports: [MongooseModule.forFeature([{ name: USER_MODEL, schema: UserSchema }])],
  controllers: [UserManagementController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
