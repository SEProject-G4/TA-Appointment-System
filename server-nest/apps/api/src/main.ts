import "reflect-metadata";
import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { ApiModule } from "./api.module.js";
import { SESSION_MIDDLEWARE } from "./auth/auth.module.js";

const port = Number(process.env.PORT ?? 5001);
if (!Number.isInteger(port) || port < 0 || port > 65535) {
  throw new Error("PORT must be an integer between 0 and 65535");
}

const app = await NestFactory.create(ApiModule);
app.setGlobalPrefix("api");
app.enableCors({
  origin: [
    "http://localhost:5173",
    "http://localhost:3000",
    "https://ta-appointment-system.vercel.app",
    ...(process.env.FRONTEND_URL ? [process.env.FRONTEND_URL] : []),
  ],
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
});
app.use(app.get(SESSION_MIDDLEWARE));
app.enableShutdownHooks();
await app.listen(port);
Logger.log(`API listening on port ${new URL(await app.getUrl()).port}`, "Bootstrap");
