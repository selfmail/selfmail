import { PgClient, schema } from "@selfmail/db-drizzle";
import { hasPermissions } from "@selfmail/effect-permissions";
import { StripePayments } from "@selfmail/payments-processor-stripe";
import { Config, Effect } from "effect";
import { NotFoundError, PaymentsError } from "../errors";
import { retrieveWorkspace } from "../helpers/workspace";
import { retrieveOrCreateCustomerId } from "./customer";

export interface CheckoutParams {
  workspaceId: string;
  priceId: string;
  createdByMemberId: string;
  seats?: number;
}

const CheckoutConfig = Config.all({
  /**With protocol included for dashboard (eg https://dashboard.selfmail.app) */
  selfmailBaseUrl: Config.String("SELFMAIL_BASE_URL"),
});

export const checkout = Effect.fn("payments/checkout")(function* (
  params: CheckoutParams
) {
  const stripe = yield* StripePayments;
  const db = yield* PgClient;
  const config = yield* CheckoutConfig;
  const workspace = yield* retrieveWorkspace(params.workspaceId);

  yield* hasPermissions({
    memberId: params.createdByMemberId,
    workspaceId: params.workspaceId,
    permissions: ["checkout:create"],
  });

  const customerId = yield* retrieveOrCreateCustomerId({
    workspaceId: params.workspaceId,
    workspaceName: workspace.name,
  });

  // Check whether the workspace has access to the priceId
  const price = yield* db.query.price.findFirst({
    where: {
      id: params.priceId,
    },
  });

  if (!price) {
    return yield* new NotFoundError({
      message: `Price with id ${params.priceId} not found.`,
    });
  }

  if (price?.visibility === "private") {
    const priceAccess = yield* db.query.billingPriceAccess.findFirst({
      where: {
        priceId: params.priceId,
        workspaceId: params.workspaceId,
      },
    });

    if (!priceAccess) {
      return yield* new NotFoundError({
        message: `Price with id ${params.priceId} is private and not accessible for workspace ${params.workspaceId}.`,
      });
    }
  }

  const plan = yield* db.query.plan.findFirst({
    where: {
      id: price.planId,
    },
  });

  if (!plan) {
    return yield* new NotFoundError({
      message: `Plan with id ${price.planId} not found.`,
    });
  }

  if (plan.visibility === "private") {
    const planAccess = yield* db.query.billingProductAccess.findFirst({
      where: {
        productId: plan.id,
        workspaceId: params.workspaceId,
      },
    });

    if (!planAccess) {
      return yield* new NotFoundError({
        message: `Plan with id ${plan.id} is private and not accessible for workspace ${params.workspaceId}.`,
      });
    }
  }

  // Idempotenty Key and database checkout id
  const randomCheckoutId = crypto.randomUUID();

  // TODO: create cancel and success urls
  const checkout = yield* stripe.createCheckout({
    cancelUrl: `${config.selfmailBaseUrl}/${params.workspaceId}/settings/billing`,
    successUrl: `${config.selfmailBaseUrl}/${params.workspaceId}/settings/billing`,
    priceId: price.stripePriceId,
    checkoutId: randomCheckoutId,
    customerId,
    quantity: params.seats ?? 1,
    metadata: {
      workspaceId: params.workspaceId,
    },
  });

  if (!checkout.url) {
    yield* new PaymentsError({
      cause: null,
      message: "Failed to create checkout session",
    });
  }

  // Save the checkout session in the database
  yield* db.insert(schema.checkout).values({
    id: randomCheckoutId,
    workspaceId: params.workspaceId,
    seats: params.seats ?? 1,
    createdBy: params.createdByMemberId,
    createdAt: new Date(),
    price: params.priceId,
  });

  // Create new billing operation
  yield* db.insert(schema.billingOperation).values({
    id: crypto.randomUUID(),
    workspaceId: params.workspaceId,
    type: "checkout_created",
    status: "pending",
    payload: {
      checkoutId: checkout.id,
    },
  });

  // TODO: add logs, audit logs and product analytics events

  return checkout;
});
