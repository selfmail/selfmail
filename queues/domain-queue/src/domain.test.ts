import { afterEach, expect, mock, spyOn, test } from "bun:test";
import dns from "node:dns/promises";
import { BullMQService } from "@selfmail/bullmq";
import { UnrecoverableError } from "bullmq";
import { Cause, Effect } from "effect";
import { ConnectionError, SqlError, SqlSyntaxError } from "effect/sql/SqlError";
import { checkDomainRecords } from "./check-domain";
import { addDomainToQueue, verifyDomainRecordsExternal } from "./queue";
import { processDomainJob, runDomainWorker } from "./worker";

const server = "mail.example.org";
const domain = { domain: "example.com", verificationToken: "token" };
const job = { domainId: "92fe2296-6446-4626-bd5a-2efee927bf5f" };

afterEach(() => mock.restore());

test("enqueue validates the payload before adding a check-domain job", async () => {
  const add = mock(() => Effect.succeed("job-1"));
  const enqueue = (id: string) =>
    Effect.runPromise(
      addDomainToQueue(id).pipe(
        Effect.provideService(BullMQService, { add, listen: () => Effect.void })
      )
    );

  await expect(enqueue("invalid-id")).rejects.toThrow();
  expect(add).not.toHaveBeenCalled();
  expect(await enqueue(job.domainId)).toBe("job-1");
  expect(add).toHaveBeenCalledWith(
    "domain-queue",
    "check-domain",
    job,
    expect.objectContaining({
      attempts: 5,
      removeOnComplete: true,
      removeOnFail: true,
    })
  );
});

test("invalid and missing domains fail permanently", async () => {
  const findDomain = mock(() => Effect.succeed(undefined));
  await expect(
    Effect.runPromise(
      processDomainJob({ domainId: "bad-id" }, findDomain, server)
    )
  ).rejects.toBeInstanceOf(UnrecoverableError);
  expect(findDomain).not.toHaveBeenCalled();
  await expect(
    Effect.runPromise(processDomainJob(job, findDomain, server))
  ).rejects.toBeInstanceOf(UnrecoverableError);
  expect(findDomain).toHaveBeenCalledWith(job.domainId);
});

test("only transient database failures allow BullMQ to retry", async () => {
  const fail = (reason: SqlError["reason"]) => {
    const cause = Cause.fail(new SqlError({ reason }));
    const findDomain = () => Effect.fail(new Error("Query failed", { cause }));
    return Effect.runPromise(
      Effect.flip(processDomainJob(job, findDomain, server))
    );
  };
  const cause = new Error("Database failure");
  expect(await fail(new ConnectionError({ cause }))).not.toBeInstanceOf(
    UnrecoverableError
  );
  expect(await fail(new SqlSyntaxError({ cause }))).toBeInstanceOf(
    UnrecoverableError
  );
});

test("verified domains skip DNS", async () => {
  const mx = spyOn(dns, "resolveMx").mockResolvedValue([]);
  const txt = spyOn(dns, "resolveTxt").mockResolvedValue([]);
  const findDomain = () =>
    Effect.succeed({ ...domain, verified: true, verifiedAt: new Date() });
  await Effect.runPromise(processDomainJob(job, findDomain, server));
  expect(mx).not.toHaveBeenCalled();
  expect(txt).not.toHaveBeenCalled();
});

test("the worker checks unverified domains from the domain queue", async () => {
  const mx = spyOn(dns, "resolveMx").mockResolvedValue([]);
  const txt = spyOn(dns, "resolveTxt").mockResolvedValue([]);
  const findDomain = () =>
    Effect.succeed({ ...domain, verified: false, verifiedAt: null });
  await Effect.runPromise(
    runDomainWorker(findDomain).pipe(
      Effect.provideService(BullMQService, {
        add: () => Effect.die("Unexpected enqueue"),
        listen: (name, handle) => {
          expect(name).toBe("domain-queue");
          return handle(job).pipe(Effect.scoped, Effect.orDie);
        },
      })
    )
  );
  expect(mx).toHaveBeenCalledWith(domain.domain);
  expect(txt).toHaveBeenCalledTimes(4);
});

test("checks all five records and retries transient failures", async () => {
  const mx = spyOn(dns, "resolveMx")
    .mockRejectedValueOnce({ code: "ETIMEOUT" })
    .mockResolvedValue([{ exchange: "MAIL.EXAMPLE.ORG.", priority: 10 }]);
  const values: Record<string, string[]> = {
    "example.com": ["v=spf1 include:_spf.mail.example.org ~all"],
    "selfmail._domainkey.example.com": ["v=DKIM1; k=rsa; p=YOUR_PUBLIC_KEY"],
    "_selfmail.example.com": ["selfmail-verification=", "token"],
    "_dmarc.example.com": ["v=DMARC1; p=none"],
  };
  spyOn(dns, "resolveTxt").mockImplementation((host) =>
    Promise.resolve([values[host] ?? []])
  );
  const result = await Effect.runPromise(checkDomainRecords(domain, server));
  expect(result.verified).toBe(true);
  expect(result.records.verification.actual).toEqual([
    "selfmail-verification=token",
  ]);
  expect(mx).toHaveBeenCalledTimes(2);
});

test("manual verification distinguishes a missing record from a mismatched answer", async () => {
  const mx = spyOn(dns, "resolveMx").mockRejectedValue({ code: "ENODATA" });
  spyOn(dns, "resolveTxt").mockResolvedValue([["wrong"]]);
  const { records, verified } = await verifyDomainRecordsExternal({
    domain: { id: job.domainId, domain: domain.domain },
    verificationToken: domain.verificationToken,
  });
  expect(verified).toBe(false);
  expect(mx).toHaveBeenCalledTimes(1);
  expect(records.mx.error).toBeTruthy();
  expect(records.spf).toMatchObject({
    valid: false,
    error: null,
    actual: ["wrong"],
  });
});
