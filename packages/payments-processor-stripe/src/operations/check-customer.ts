import { Effect } from "effect";
import { PaymentsError } from "../errors";
import { StripeService } from "../services/stripe";

export const checkCustomerExists = Effect.fn(
  "stripe-payments/checkCustomerExists"
)(function* (workspaceId: string) {
  const stripe = yield* StripeService;
  yield* Effect.tryPromise({
    try: () =>
      stripe.customers.search({
        query: `metadata['workspaceId']:'${workspaceId}'`,
      }),
    catch: (cause) =>
      new PaymentsError({
        cause,
        message: "Failed to check if customer exists",
      }),
  });
});
