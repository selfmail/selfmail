import { BunRuntime } from "@effect/platform-bun";
import { BullMQLive } from "@selfmail/bullmq";
import { PgClient, PgClientLive } from "@selfmail/db-drizzle";
import { Effect, Layer } from "effect";
import { runDomainWorker } from "./worker";

const program = Effect.gen(function* () {
  const db = yield* PgClient;

  yield* runDomainWorker((id) =>
    db.query.domain.findFirst({
      where: { id },
      columns: {
        domain: true,
        verificationToken: true,
        verified: true,
        verifiedAt: true,
      },
    })
  );
});

BunRuntime.runMain(
  program.pipe(Effect.provide(Layer.merge(BullMQLive, PgClientLive)))
);
