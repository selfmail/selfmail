import { type JobsOptions, Queue, Worker } from "bullmq";
import { Config, Context, Effect, Layer, RcMap } from "effect";

const make = Effect.gen(function* () {
  const url = yield* Config.NonEmptyString("REDIS_URL");

  const queues = yield* RcMap.make({
    idleTimeToLive: "5 minutes",
    lookup: (name: string) =>
      Effect.acquireRelease(
        Effect.try(
          () =>
            new Queue<unknown>(name, {
              connection: { url, maxRetriesPerRequest: 1 },
            })
        ),
        (queue) => Effect.promise(() => queue.close())
      ),
  });

  const add = (name: string, job: string, data: unknown, opts?: JobsOptions) =>
    Effect.gen(function* () {
      const queue = yield* RcMap.get(queues, name);
      const result = yield* Effect.tryPromise(() => queue.add(job, data, opts));
      return result.id;
    }).pipe(Effect.scoped);

  const listen = <E, R>(
    name: string,
    handle: (data: unknown) => Effect.Effect<void, E, R>
  ) =>
    Effect.gen(function* () {
      const context = yield* Effect.context<R>();
      const run = Effect.runPromiseWith(context);

      const worker = yield* Effect.acquireRelease(
        Effect.try(
          () =>
            new Worker<unknown, void>(
              name,
              (job) => run(Effect.scoped(handle(job.data))),
              {
                autorun: false,
                connection: { url, maxRetriesPerRequest: null },
              }
            )
        ),
        (worker) => Effect.promise(() => worker.close())
      );

      worker.on("error", (error) => {
        Effect.runForkWith(context)(Effect.logError(error));
      });

      yield* Effect.tryPromise(() => worker.run());
    }).pipe(Effect.scoped);

  return { add, listen };
});

export class BullMQService extends Context.Service<BullMQService>()(
  "selfmail/BullMQService",
  { make }
) {}

export const BullMQLive = Layer.effect(BullMQService, make);

export const defineQueue = <T>(name: string, job: string) => ({
  add: (data: T, opts?: JobsOptions) =>
    BullMQService.use((mq) => mq.add(name, job, data, opts)),
  listen: <E, R>(handle: (data: unknown) => Effect.Effect<void, E, R>) =>
    BullMQService.use((mq) => mq.listen(name, handle)),
});
