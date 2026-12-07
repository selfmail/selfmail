import { Context, Effect, Layer } from "effect";
import {
  type CheckoutParams,
  createCheckout,
} from "./operations/create-checkout";
import { createCustomer } from "./operations/create-customer";
import { decreaseSeatCount } from "./operations/decrease-seat-count";
import { increaseSeatCount } from "./operations/increase-seat-count";
import { webhookHandler } from "./operations/webhook";
import { StripeLive, StripeService } from "./services/stripe";

export class StripePayments extends Context.Service<StripePayments>()(
  "selfmail/StripePayments",
  {
    make: Effect.gen(function* () {
      const stripe = yield* StripeService;

      return {
        createCustomer: (email: string) =>
          createCustomer(email).pipe(
            Effect.provideService(StripeService, stripe)
          ),

        decreaseSeatCount: (subscriptionId: string) =>
          decreaseSeatCount(subscriptionId).pipe(
            Effect.provideService(StripeService, stripe)
          ),

        increaseSeatCount: (subscriptionId: string) =>
          increaseSeatCount(subscriptionId).pipe(
            Effect.provideService(StripeService, stripe)
          ),

        processWebhooks: (payload: string) =>
          webhookHandler(payload).pipe(
            Effect.provideService(StripeService, stripe)
          ),

        createCheckout: (params: CheckoutParams) =>
          createCheckout(params).pipe(
            Effect.provideService(StripeService, stripe)
          ),
      };
    }),
  }
) {
  static readonly layer = Layer.effect(this, this.make).pipe(
    Layer.provide(StripeLive)
  );
}

export const StripePaymentsLive = StripePayments.layer;
