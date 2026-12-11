import { StripePaymentsLive } from "@selfmail/payments-processor-stripe";
import { Context, Effect, Layer } from "effect";
import { type CheckoutParams, checkout } from "./operations/checkout";

export class PaymentsService extends Context.Service<PaymentsService>()(
  "selfmail/Payments",
  {
    make: Effect.sync(() => {
      return {
        checkout: (params: CheckoutParams) => checkout(params),
      };
    }),
  }
) {
  static readonly layer = Layer.effect(this, this.make).pipe(
    Layer.provide(StripePaymentsLive)
  );
}

export const PaymentsLive = PaymentsService.layer;
