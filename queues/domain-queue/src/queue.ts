import { defineQueue } from "@selfmail/bullmq";
import { Config, Effect, Schema } from "effect";
import { checkDomainRecords } from "./check-domain";

export const mailServer = Config.NonEmptyString("MAIL_SERVER_URL").pipe(
  Config.withDefault("mail.selfmail.app")
);

export const domainJob = Schema.Struct({
  domainId: Schema.String.check(Schema.isUUID()),
});

export const domainQueue = defineQueue<typeof domainJob.Type>(
  "domain-queue",
  "check-domain"
);

export const addDomainToQueue = Effect.fn("DomainQueue/add")(function* (
  domainId: string
) {
  const data = yield* Schema.decodeUnknownEffect(domainJob)({ domainId });
  return yield* domainQueue.add(data, {
    attempts: 5,
    backoff: { type: "exponential", delay: 1000 },
    removeOnComplete: true,
    removeOnFail: true,
  });
});

interface VerifyDomainRecordsInput {
  domain: { id: string; domain: string };
  verificationToken: string;
}

export const verifyDomainRecordsExternal = ({
  domain,
  verificationToken,
}: VerifyDomainRecordsInput) =>
  Effect.runPromise(
    Effect.flatMap(mailServer, (server) =>
      checkDomainRecords({ domain: domain.domain, verificationToken }, server)
    )
  );
