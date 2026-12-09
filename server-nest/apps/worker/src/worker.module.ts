import { MessageChannel } from "node:worker_threads";
import type { OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import { Logger, Module } from "@nestjs/common";

@Module({})
export class WorkerModule implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(WorkerModule.name);
  private readonly idleChannel = new MessageChannel();

  onApplicationBootstrap() {
    // A queue connection will keep the process alive once jobs are migrated.
    this.idleChannel.port1.ref();
    this.logger.log("Worker started");
  }

  onApplicationShutdown() {
    this.idleChannel.port1.close();
    this.idleChannel.port2.close();
    this.logger.log("Worker stopped");
  }
}
