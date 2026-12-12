import { Data, Effect, Schema } from "effect";
import Stripe from "stripe";

export class InvalidPaymentEvent extends Data.TaggedError(
  "InvalidPaymentEvent"
) {}

export interface PaymentJobData {
  payload: string;
  signature: string;
  receivedAt: number;
}

const jobSchema = Schema.Struct({
  payload: Schema.String,
  signature: Schema.String,
  receivedAt: Schema.Int.check(Schema.isGreaterThan(0)),
});

const eventSchema = Schema.Struct({
  id: Schema.String,
  object: Schema.Literal("event"),
  type: Schema.String,
  data: Schema.Struct({ object: Schema.Struct({ id: Schema.String }) }),
});

export const parsePaymentEvent = (data: unknown, webhookSecret: string) =>
  Effect.gen(function* () {
    const job = yield* Schema.decodeUnknownEffect(jobSchema)(data);

    // Use the server's receipt time so queue delays do not expire valid signatures.
    const event = yield* Effect.tryPromise(() =>
      Stripe.webhooks.constructEventAsync(
        job.payload,
        job.signature,
        webhookSecret,
        undefined,
        undefined,
        job.receivedAt
      )
    );

    yield* Schema.decodeUnknownEffect(eventSchema)(event);
    return event;
  }).pipe(Effect.mapError(() => new InvalidPaymentEvent()));
