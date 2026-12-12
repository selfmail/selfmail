import { Effect } from "effect";
import type Stripe from "stripe";

export const webhookHandler = Effect.fn("Payments/webhookHandler")(function* (
  event: Stripe.Event
) {
  yield* Effect.logInfo("Received Stripe webhook", {
    eventId: event.id,
    eventType: event.type,
  });
});
