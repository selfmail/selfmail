import { Effect } from "effect";
import { PaymentsError } from "../errors";
import { StripeClient } from "../services/stripe";

export const createCustomer = Effect.fn("Payments/createCustomer")(function* (
  email: string
) {
  const stripe = yield* StripeClient;

  const customer = yield* Effect.tryPromise({
    try: () => stripe.customers.create({ email }),
    catch: (cause) =>
      new PaymentsError({
        message: "Failed to create customer",
        cause,
      }),
  });

  return customer;
});
