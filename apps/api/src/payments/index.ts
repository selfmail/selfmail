import { BullMQLive } from "@selfmail/bullmq";
import { addPaymentToQueue } from "@selfmail/payment-processing-queue";
import { Effect, ManagedRuntime, Predicate } from "effect";
import { Hono } from "hono";

export const paymentRuntime = ManagedRuntime.make(BullMQLive);
export const payments = new Hono();

payments.post("/webhook", async (context) => {
  const signature = context.req.header("stripe-signature");
  if (!signature) {
    return context.json({ error: "Missing Stripe signature" }, 400);
  }

  const payload = await context.req.text();
  try {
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
});
