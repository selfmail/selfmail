import { BunRuntime } from "@effect/platform-bun";
import { BullMQLive } from "@selfmail/bullmq";
import { PaymentsLive, PaymentsService } from "@selfmail/payments";
import { Effect, Layer } from "effect";
import { runPaymentWorker } from "./worker";

const program = runPaymentWorker((event) =>
  PaymentsService.use((payments) => payments.processWebhooks(event))
);

BunRuntime.runMain(
  program.pipe(Effect.provide(Layer.merge(BullMQLive, PaymentsLive)))
);
