import dns from "node:dns/promises";
import { Effect, Predicate, Result, Schedule } from "effect";

interface DomainRecordsInput {
  domain: string;
  verificationToken: string;
}

const transientDnsCodes = new Set([
  "EAI_AGAIN",
  "ETIMEOUT",
  "ESERVFAIL",
  "ECONNREFUSED",
]);

function checkRecord<T>(
  type: "MX" | "TXT",
  hostname: string,
  expected: string,
  lookup: () => Promise<T[]>,
  matches: (record: T) => boolean
) {
  return Effect.gen(function* () {
    const result = yield* Effect.tryPromise(lookup).pipe(
      Effect.retry({
        times: 2,
        schedule: Schedule.exponential("100 millis"),
        while: ({ cause }) =>
          Predicate.hasProperty(cause, "code") &&
          transientDnsCodes.has(String(cause.code)),
      }),
      Effect.result
    );
    const actual = Result.getOrElse(result, () => []);
    return {
      type,
      hostname,
      expected,
      actual,
      valid: actual.some(matches),
      error: Result.isFailure(result)
        ? "DNS lookup failed or record is missing"
        : null,
    };
  });
}

const trailingDot = /\.$/;
const normalizeHostname = (value: string) =>
  value.toLowerCase().replace(trailingDot, "");

const verifyMx = (hostname: string, expected: string) =>
  checkRecord(
    "MX",
    hostname,
    expected,
    () => dns.resolveMx(hostname),
    ({ exchange }) =>
      normalizeHostname(exchange) === normalizeHostname(expected)
  );

const verifyTxt = (hostname: string, expected: string) =>
  checkRecord(
    "TXT",
    hostname,
    expected,
    async () => (await dns.resolveTxt(hostname)).map((parts) => parts.join("")),
    (value) => value === expected
  );

export const checkDomainRecords = Effect.fn("DomainQueue/checkRecords")(
  function* (
    { domain, verificationToken }: DomainRecordsInput,
    server: string
  ) {
    const records = yield* Effect.all(
      {
        mx: verifyMx(domain, server),
        spf: verifyTxt(domain, `v=spf1 include:_spf.${server} ~all`),
        dkim: verifyTxt(
          `selfmail._domainkey.${domain}`,
          "v=DKIM1; k=rsa; p=YOUR_PUBLIC_KEY"
        ),
        verification: verifyTxt(
          `_selfmail.${domain}`,
          `selfmail-verification=${verificationToken}`
        ),
        dmarc: verifyTxt(`_dmarc.${domain}`, "v=DMARC1; p=none"),
      },
      { concurrency: "unbounded" }
    );

    return {
      verified: Object.values(records).every((record) => record.valid),
      records,
    };
  }
);
