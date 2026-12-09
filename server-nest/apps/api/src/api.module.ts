import { Module } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";
import { requireEnv } from "./api.config.js";
import { AuthModule } from "./auth/auth.module.js";
import { HealthController } from "./health.controller.js";
import { UsersModule } from "./users/users.module.js";

@Module({
  imports: [
    MongooseModule.forRootAsync({
      useFactory: () => ({ uri: requireEnv("MONGO_URI"), autoCreate: false, autoIndex: false }),
    }),
    AuthModule,
    UsersModule,
  ],
  controllers: [HealthController],
})
export class ApiModule {}
