import { defineQueue } from "@selfmail/bullmq";
import { Config, Effect, Redacted } from "effect";
import { type PaymentJobData, parsePaymentEvent } from "./event";

export const paymentQueue = defineQueue<PaymentJobData>(
  "payment-processing",
  "process-payment"
);

export const webhookSecret = Config.Redacted("STRIPE_WEBHOOK_SECRET");

export const addPaymentToQueue = Effect.fn("PaymentQueue/add")(function* (
  payload: string,
  signature: string
) {
  const data = { payload, signature, receivedAt: Date.now() };
  const secret = Redacted.value(yield* webhookSecret);
  const event = yield* parsePaymentEvent(data, secret);

  return yield* paymentQueue.add(data, {
    jobId: event.id,
    attempts: 5,
    backoff: { type: "exponential", delay: 1000 },
    removeOnComplete: { age: 86_400 },
  });
});
