import { Context, Effect, Layer } from "effect";
import { createCustomer } from "./operations/create-customer";
import { decreaseSeatCount } from "./operations/decrease-seat-count";
import { increaseSeatCount } from "./operations/increase-seat-count";
import { webhookHandler } from "./operations/webhook";
import { StripeLive } from "./services/stripe";

export class StripePayments extends Context.Service<StripePayments>()(
  "selfmail/Payments",
  {
    make: Effect.gen(function* () {
      return {
        createCustomer: (email: string) =>
          createCustomer(email).pipe(Effect.provide(StripeLive)),
        decreaseSeatCount: (subscriptionId: string) =>
          decreaseSeatCount(subscriptionId).pipe(Effect.provide(StripeLive)),
        increaseSeatCount: (subscriptionId: string) =>
          increaseSeatCount(subscriptionId).pipe(Effect.provide(StripeLive)),
        processWebhooks: (payload: string) =>
          webhookHandler(payload).pipe(Effect.provide(StripeLive)),
      };
    }),
  }
) {
  static readonly layer = Layer.effect(this, this.make).pipe(
    Layer.provide(StripeLive)
  );
}

export const StripePaymentsLive = StripePayments.layer;
