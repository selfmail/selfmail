import { Data } from "effect";

export class NetworkError extends Data.TaggedError("NetworkError")<{
  message: string;
}> {}

export class SubscriptionNotFoundError extends Data.TaggedError(
  "SubscriptionNotFoundError"
)<{
  subscriptionId: string;
}> {}

export class InvalidSubscriptionError extends Data.TaggedError(
  "InvalidSubscriptionError"
)<{
  subscriptionId: string;
  message?: string;
}> {}

export class PaymentsError extends Data.TaggedError("PaymentsError")<{
  message: string;
  cause: unknown;
}> {}

export class StripePriceNotFoundError extends Data.TaggedError(
  "StripePriceNotFoundError"
)<{
  priceId: string;
}> {}
