import { PgClient, schema } from "@selfmail/db-drizzle";
import { StripePayments } from "@selfmail/payments-processor-stripe";
import { Effect } from "effect";
import { PaymentsError } from "../errors";

export const createCustomer = Effect.fn("payments/createCustomer")(function* ({
  workspaceId,
  workspaceName,
}: {
  workspaceId: string;
  workspaceName: string;
}) {
  const stripe = yield* StripePayments;
  const db = yield* PgClient;

  const customer = yield* stripe.createCustomer({
    workspaceId,
    name: workspaceName,
  });

  if (!customer) {
    yield* new PaymentsError({
      cause: null,
      message: "Failed to create customer.",
    });
  }

  yield* db
    .insert(schema.billingCustomer)
    .values({
      stripeCustomerId: customer.id,
      workspaceId,
    })
    .pipe();

  return customer;
});

export const retrieveOrCreateCustomerId = Effect.fn(
  "payments/retrieveOrCreateCustomerId"
)(function* ({
  workspaceId,
  workspaceName,
}: {
  workspaceId: string;
  workspaceName: string;
}) {
  const db = yield* PgClient;

  let customerId = yield* db.query.billingCustomer
    .findFirst({
      where: { workspaceId },
    })
    .pipe(Effect.map((customer) => customer?.stripeCustomerId));

  if (!customerId) {
    const customer = yield* createCustomer({
      workspaceName,
      workspaceId,
    });

    customerId = customer.id;
  }

  return customerId;
});
