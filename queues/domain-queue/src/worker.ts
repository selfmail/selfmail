import type { schema } from "@selfmail/db-drizzle";
import { UnrecoverableError } from "bullmq";
import { Cause, Effect, Schema } from "effect";
import { isSqlError } from "effect/sql/SqlError";
import { checkDomainRecords } from "./check-domain";
import { domainJob, domainQueue, mailServer } from "./queue";

type DomainRecord = Pick<
  typeof schema.domain.$inferSelect,
  "domain" | "verificationToken" | "verified" | "verifiedAt"
>;
type FindDomain = (
  id: string
) => Effect.Effect<DomainRecord | undefined, Error>;

function databaseError(error: Error, domainId: string) {
  const message = `Database query failed for domain ${domainId}`;
  // Drizzle wraps the SQL error in an Effect Cause.
  const cause = Cause.isCause(error.cause)
    ? Cause.squash(error.cause)
    : error.cause;
  return isSqlError(cause) && cause.isRetryable
    ? new Error(message, { cause })
    : new UnrecoverableError(message);
}

export const processDomainJob = Effect.fn("DomainQueue/process")(function* (
  data: unknown,
  findDomain: FindDomain,
  server: string
) {
  const { domainId } = yield* Schema.decodeUnknownEffect(domainJob)(data).pipe(
    Effect.mapError(() => new UnrecoverableError("Invalid domain job"))
  );

  const domain = yield* findDomain(domainId).pipe(
    Effect.mapError((error) => databaseError(error, domainId))
  );
  if (!domain) {
    return yield* Effect.fail(
      new UnrecoverableError(`Domain ${domainId} not found`)
    );
  }
  if (domain.verified && domain.verifiedAt) {
    return yield* Effect.logInfo("Domain already verified", { domainId });
  }

  const { verified, records } = yield* checkDomainRecords(domain, server);
  if (verified) {
    return yield* Effect.logInfo("Domain DNS records valid", { domainId });
  }

  const invalid = Object.entries(records)
    .filter(([, record]) => !record.valid)
    .map(([name]) => name);
  yield* Effect.logWarning("Domain DNS records invalid", { domainId, invalid });
});

export const runDomainWorker = (findDomain: FindDomain) =>
  Effect.gen(function* () {
    const server = yield* mailServer;
    yield* domainQueue.listen((data) =>
      processDomainJob(data, findDomain, server).pipe(
        Effect.tapError((error) =>
          Effect.logError("Domain job failed", error.message)
        )
      )
    );
  });
