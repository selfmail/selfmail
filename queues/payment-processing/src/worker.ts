import { UnrecoverableError } from "bullmq";
import { Effect, Redacted } from "effect";
import type Stripe from "stripe";
import { parsePaymentEvent } from "./event";
import { paymentQueue, webhookSecret } from "./queue";

export const runPaymentWorker = <E, R>(
  handle: (event: Stripe.Event) => Effect.Effect<void, E, R>
) =>
  Effect.gen(function* () {
    const secret = Redacted.value(yield* webhookSecret);

    yield* paymentQueue.listen((data) =>
      parsePaymentEvent(data, secret).pipe(
        Effect.mapError(() => new UnrecoverableError("Invalid payment job")),
        Effect.flatMap(handle)
      )
    );
  });
