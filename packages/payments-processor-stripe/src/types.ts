import type { Effect } from "effect";
import type Stripe from "stripe";
import type {
  InvalidSubscriptionError,
  NetworkError,
  PaymentsError,
  SubscriptionNotFoundError,
} from "./errors";

export interface PaymentsType {
  readonly processWebhooks: (
    payload: Stripe.Event
  ) => Effect.Effect<void, NetworkError>;

  readonly decreaseSeatCount: (
    subscriptionId: string
  ) => Effect.Effect<
    void,
    | NetworkError
    | SubscriptionNotFoundError
    | InvalidSubscriptionError
    | PaymentsError
  >;

  readonly increaseSeatCount: (
    subscriptionId: string
  ) => Effect.Effect<void, PaymentsError | SubscriptionNotFoundError>;

  readonly createCustomer: (
    email: string
  ) => Effect.Effect<Stripe.Customer, NetworkError | PaymentsError, Stripe>;
}
