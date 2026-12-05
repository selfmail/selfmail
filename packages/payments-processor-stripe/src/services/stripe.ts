import { Config, Context, Effect, Layer, Redacted } from "effect";
import Stripe from "stripe";

export const StripeConfig = Config.all({
  secretKey: Config.Redacted("STRIPE_SECRET_KEY"),
  webhookSecret: Config.Redacted("STRIPE_WEBHOOK_SECRET"),
});

export const StripeClient = Context.Service<Stripe>("selfmail/StripeClient");

export const StripeLive = Layer.effect(
  StripeClient,
  Effect.gen(function* () {
    const config = yield* StripeConfig;

    const stripe = new Stripe(Redacted.value(config.secretKey));

    yield* Effect.logInfo("Stripe service initialized");

    return stripe;
  })
);
