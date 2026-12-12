import { StripePayments } from "@selfmail/payments-processor-stripe";
import { Effect } from "effect";

export const webhooks = Effect.gen(function* () {
  const stripe = yield* StripePayments;
  return stripe.processWebhooks;
});
