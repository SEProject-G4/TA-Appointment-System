import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { getConnectionToken } from "@nestjs/mongoose";
import MongoStore from "connect-mongo";
import session from "express-session";
import type { Connection } from "mongoose";
import { requireEnv } from "../api.config.js";
import { UsersModule } from "../users/users.module.js";
import { SessionRolesGuard } from "./session-roles.guard.js";

declare module "express-session" {
  interface SessionData {
    userId?: string;
  }
}

export const SESSION_MIDDLEWARE = Symbol("SESSION_MIDDLEWARE");
const sessionLifetimeSeconds = 24 * 60 * 60;

@Module({
  imports: [UsersModule],
  providers: [
    { provide: APP_GUARD, useClass: SessionRolesGuard },
    {
      provide: SESSION_MIDDLEWARE,
      inject: [getConnectionToken()],
      useFactory: (connection: Connection) => {
        const production = process.env.NODE_ENV === "production";
        return session({
          name: "connect.sid",
          secret: requireEnv("SESSION_SECRET"),
          resave: false,
          saveUninitialized: false,
          store: MongoStore.create({
            client: connection.getClient(),
            dbName: connection.name,
            collectionName: "sessions",
            ttl: sessionLifetimeSeconds,
            touchAfter: sessionLifetimeSeconds,
          }),
          cookie: {
            path: "/",
            httpOnly: true,
            secure: production,
            sameSite: production ? "none" : "lax",
            maxAge: sessionLifetimeSeconds * 1000,
          },
        });
      },
    },
  ],
  exports: [SESSION_MIDDLEWARE],
})
export class AuthModule {}
