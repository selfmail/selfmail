import { PgClient } from "@selfmail/db-drizzle";
import { StripePayments } from "@selfmail/payments-processor-stripe";
import { Effect } from "effect";
import { DatabaseError, NotFoundError } from "../errors";

export interface CheckoutParams {
  workspaceId: string;
  priceId: string;
  seats?: number;
}

export const checkout = Effect.fn("payments/checkout")(function* (
  params: CheckoutParams
) {
  const stripe = yield* StripePayments;
  const db = yield* PgClient;

  const workspace = yield* db.query.workspace
    .findFirst({ where: { id: params.workspaceId } })
    .pipe(
      Effect.mapError(
        (cause) =>
          new DatabaseError({
            message: "Failed to fetch workspace",
            cause,
          })
      )
    );

  if (!workspace) {
    return yield* new NotFoundError({
      message: "Workspace not found",
    });
  }

  return yield* stripe.createCheckout({
    cancelUrl: `https://app.selfmail.io/workspaces/${params.workspaceId}/settings/billing`,
    successUrl: `https://app.selfmail.io/workspaces/${params.workspaceId}/settings/billing`,
    priceId: params.priceId,
    checkoutId: params.workspaceId,
    customerId: params.workspaceId,
    quantity: 1,
  });
});
