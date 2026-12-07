import { Effect, Schedule } from "effect";
import type Stripe from "stripe";
import { PaymentsError } from "../errors";
import { StripeService } from "../services/stripe";

export interface CheckoutParams {
  priceId: string;
  customerId: string;
  quantity: number;
  successUrl: string;
  cancelUrl: string;
  metadata?: Stripe.MetadataParam;
  checkoutId: string;
}

export const createCheckout = Effect.fn("Payments/createCheckout")(function* ({
  priceId,
  quantity,
  cancelUrl,
  successUrl,
  checkoutId,
  customerId,
  metadata,
}: CheckoutParams) {
  const stripe = yield* StripeService;

  const session = yield* Effect.tryPromise({
    try: () =>
      stripe.checkout.sessions.create(
        {
          line_items: [
            {
              price: priceId,
              quantity,
            },
          ],
          customer: customerId,
          mode: "subscription",
          success_url: successUrl,
          cancel_url: cancelUrl,
          metadata,
        },
        {
          idempotencyKey: checkoutId,
        }
      ),
    catch: (cause) =>
      new PaymentsError({
        message: "Failed to create Checkout.",
        cause,
      }),
  }).pipe(Effect.retry({ times: 3, schedule: Schedule.spaced("1 second") }));

  if (!session.url) {
    return yield* new PaymentsError({
      message: "Checkout session has no URL.",
      cause: null,
    });
  }

  return session.url;
});
