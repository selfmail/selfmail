import { Context, Data, Effect, Layer } from "effect";
import { Redis } from "ioredis";

interface RedisConnectionParams {
  host: string;
  port: number;
  password?: string;
}

class RedisConnectionError extends Data.TaggedError(
  "RedisService/RedisConnectionError"
)<{
  message: string;
  cause: unknown;
}> {}

export class RedisService extends Context.Service<RedisService>()(
  "selfmail/RedisService",
  {
    make: Effect.sync(() =>
      Effect.fn("RedisServiceConnection")(function* (
        params: RedisConnectionParams
      ) {
        // Create new Redis Ressource, and ensure it is properly released when no longer needed
        const redis = yield* Effect.acquireRelease(
          Effect.try({
            try: () =>
              new Redis({
                host: params.host,
                port: params.port,
                password: params.password,
                maxRetriesPerRequest: 1,
              }),
            catch: (error) =>
              new RedisConnectionError({
                message: "Could not create a Redis client",
                cause: error,
              }),
          }),
          (redis) => Effect.sync(() => redis.disconnect())
        );

        yield* Effect.tryPromise({
          try: () => redis.connect(),
          catch: (error) =>
            new RedisConnectionError({
              message: "Could not establish a connection to Redis",
              cause: error,
            }),
        });

        yield* Effect.logInfo("Redis connected");

        return redis;
      })
    ),
  }
) {
  static readonly layer = Layer.effect(this, this.make);
}

export const RedisLive = RedisService.layer;
