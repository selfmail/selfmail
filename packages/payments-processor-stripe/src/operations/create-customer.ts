import { Effect } from "effect";
import { PaymentsError } from "../errors";
import { StripeService } from "../services/stripe";

export interface CreateCustomerParams {
  name: string;
  workspaceId: string;
}

export const createCustomer = Effect.fn("Payments/createCustomer")(function* ({
  name,
  workspaceId,
}: CreateCustomerParams) {
  const stripe = yield* StripeService;

  const customer = yield* Effect.tryPromise({
    try: () =>
      stripe.customers.create(
        {
          name,
          business_name: name,
          metadata: {
            selfmailWorkspaceId: workspaceId,
          },
        },
        {
          idempotencyKey: `customer:create:${workspaceId}`,
        }
      ),
    catch: (cause) =>
      new PaymentsError({
        message: "Failed to create customer",
        cause,
      }),
  });

  return customer;
});
