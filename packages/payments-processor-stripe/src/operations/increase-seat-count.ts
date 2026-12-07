import { Effect } from "effect";
import { PaymentsError, SubscriptionNotFoundError } from "../errors";
import { StripeService } from "../services/stripe";

export const increaseSeatCount = Effect.fn("Payments/increaseSeatCount")(
  function* (subscriptionId: string) {
    const stripe = yield* StripeService;

    const subscription = yield* Effect.tryPromise({
      try: () => stripe.subscriptions.retrieve(subscriptionId),
      catch: (_) =>
        new SubscriptionNotFoundError({
          subscriptionId,
        }),
    });

    if (!subscription) {
      return yield* new SubscriptionNotFoundError({
        subscriptionId,
      });
    }

    const updatedSubscription = yield* Effect.tryPromise({
      try: () =>
        stripe.subscriptions.update(subscriptionId, {
          quantity: subscription.quantity + 1,
        }),
      catch: (cause) =>
        new PaymentsError({
          message: "Failed to increase seat count",
          cause,
        }),
    });

    // return updatedSubscription;
  }
);
