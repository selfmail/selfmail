import { BullMQLive } from "@selfmail/bullmq";
import { addPaymentToQueue } from "../../../../queues/payment/src/queue";
import { Effect, ManagedRuntime, Predicate } from "effect";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";

export const paymentRuntime = ManagedRuntime.make(BullMQLive);
export const payments = new Hono();

// TODO: add ratelimits
payments.post(
  "/webhook",
  bodyLimit({
    maxSize: 1024 * 1024, // 1 MiB
    onError: (c) => c.json({ error: "Payload too large" }, 413),
  }),
  async (context) => {
    const signature = context.req.header("stripe-signature");
    if (!signature) {
      return context.json({ error: "Missing Stripe signature" }, 400);
    }

    const payload = await context.req.text();
    try {
      // Enqueue the payment to bullmq
      await paymentRuntime.runPromise(
        addPaymentToQueue(payload, signature).pipe(Effect.timeout("5 seconds"))
      );
      return context.json({ received: true });
    } catch (error) {
      if (Predicate.isTagged(error, "InvalidPaymentEvent")) {
        return context.json({ error: "Invalid Stripe webhook" }, 400);
      }
      return context.json({ error: "Payment queue unavailable" }, 503);
    }
  }
);
