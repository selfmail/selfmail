import { Effect } from "effect";
import {
  InvalidSubscriptionError,
  PaymentsError,
  SubscriptionNotFoundError,
} from "../errors";
import { StripeService } from "../services/stripe";

export const decreaseSeatCount = Effect.fn("Payments/decreaseSeatCount")(
  function* (subscriptionId: string) {
    const stripe = yield* StripeService;

    const subscription = yield* Effect.tryPromise({
      try: () => stripe.subscriptions.retrieve(subscriptionId),
      catch: (cause) =>
        new PaymentsError({
          message: "Failed to retrieve subscription",
          cause,
        }),
    });

    if (!subscription) {
      return yield* new SubscriptionNotFoundError({
        subscriptionId,
      });
    }

    if (subscription.quantity <= 1) {
      return yield* new InvalidSubscriptionError({
        message: "Cannot decrease seat count below 1",
        subscriptionId,
      });
    }

    const updatedSubscription = yield* Effect.tryPromise({
      try: () =>
        stripe.subscriptions.update(subscriptionId, {
          quantity: subscription.quantity - 1,
        }),
      catch: (cause) =>
        new PaymentsError({
          message: "Failed to decrease seat count",
          cause,
        }),
    });

    return updatedSubscription;
  }
);
