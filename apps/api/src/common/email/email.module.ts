import {
  Global,
  Inject,
  Injectable,
  Module,
  type OnApplicationShutdown,
} from "@nestjs/common";
import { Queue } from "bullmq";
import { EmailProducer } from "./email-producer.service.js";
import {
  createQueueConnection,
  EMAIL_QUEUE,
  EMAIL_QUEUE_NAME,
  type EmailJobData,
} from "./email.types.js";

@Injectable()
class EmailQueueCloser implements OnApplicationShutdown {
  constructor(
    @Inject(EMAIL_QUEUE) private readonly queue: Queue<EmailJobData>,
  ) {}

  async onApplicationShutdown(): Promise<void> {
    await this.queue.close().catch(() => undefined);
  }
}

/**
 * Sisi produsen: menyediakan antrean BullMQ dan `EmailProducer` untuk proses
 * HTTP. Worker mengimpor `EmailDeliveryModule`, bukan modul ini, agar tidak
 * membuka antrean ganda.
 */
@Global()
@Module({
  providers: [
    {
      provide: EMAIL_QUEUE,
      useFactory: (): Queue<EmailJobData> =>
        new Queue<EmailJobData>(EMAIL_QUEUE_NAME, {
          connection: createQueueConnection(),
        }),
    },
    EmailProducer,
    EmailQueueCloser,
  ],
  exports: [EMAIL_QUEUE, EmailProducer],
})
export class EmailModule {}
