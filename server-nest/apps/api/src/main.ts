import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { ApiModule } from "./api.module.js";

const port = Number(process.env.PORT ?? 5001);
if (!Number.isInteger(port) || port < 0 || port > 65535) {
  throw new Error("PORT must be an integer between 0 and 65535");
}

const app = await NestFactory.create(ApiModule);
app.setGlobalPrefix("api");
app.enableShutdownHooks();
await app.listen(port);
