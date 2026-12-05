import { expect, test } from "bun:test";
import { createServer, type Socket } from "node:net";
import { ConfigProvider, Effect } from "effect";
import { ClamAV } from "./clamav";

const contents = Buffer.from("attachment contents");
const size = Buffer.alloc(4);
size.writeUInt32BE(contents.byteLength);
const expectedRequest = Buffer.concat([
  Buffer.from("zINSTREAM\0"),
  size,
  contents,
  Buffer.alloc(4),
]);

const scanWithServer = async (
  respond: (socket: Socket) => void,
  timeout = 1000
) => {
  const sockets = new Set<Socket>();
  let received = Buffer.alloc(0);
  let responded = false;
  const server = createServer((socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
    socket.on("data", (data) => {
      received = Buffer.concat([received, data]);
      if (!responded && received.length >= expectedRequest.length) {
        responded = true;
        respond(socket);
      }
    });
  });

  try {
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });
    const address = server.address();
    if (!address || typeof address === "string") {
      throw new Error("Expected a TCP server address");
    }

    const result = await Effect.runPromise(
      Effect.gen(function* () {
        const clamav = yield* ClamAV;
        return yield* clamav.scan(new File([contents], "attachment.txt"));
      }).pipe(
        Effect.provide(ClamAV.layer),
        Effect.provideService(
          ConfigProvider.ConfigProvider,
          ConfigProvider.fromUnknown({
            CLAMAV_HOST: "127.0.0.1",
            CLAMAV_PORT: address.port,
            CLAMAV_TIMEOUT: timeout,
          })
        ),
        Effect.result
      )
    );
    return { result, received };
  } finally {
    for (const socket of sockets) {
      socket.destroy();
    }
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
};

test("ClamAV sends INSTREAM framing and reads a fragmented clean response", async () => {
  const { result, received } = await scanWithServer((socket) => {
    socket.write("stream: ");
    setTimeout(() => socket.end("OK\0"), 10);
  });
  expect(received).toEqual(expectedRequest);
  expect(result).toMatchObject({
    _tag: "Success",
    success: { score: 0, metadata: { infected: false, viruses: [] } },
  });
});

test("ClamAV reports infected attachments", async () => {
  const { result } = await scanWithServer((socket) => {
    socket.end("stream: Eicar-Test-Signature FOUND\0");
  });
  expect(result).toMatchObject({
    _tag: "Success",
    success: {
      score: 100,
      metadata: { infected: true, viruses: ["Eicar-Test-Signature"] },
    },
  });
});

test("ClamAV rejects an unexpected response", async () => {
  const { result } = await scanWithServer((socket) => {
    socket.end("stream: scan failed ERROR\0");
  });
  expect(result).toMatchObject({
    _tag: "Failure",
    failure: { _tag: "ClamAVScanError" },
  });
});

test("ClamAV fails when the server closes without a response", async () => {
  const { result } = await scanWithServer((socket) => socket.end());
  expect(result).toMatchObject({
    _tag: "Failure",
    failure: { _tag: "ClamAVScanError" },
  });
});

test("ClamAV times out when the response has no terminator", async () => {
  const { result } = await scanWithServer((socket) => {
    socket.write("stream: OK");
  }, 50);
  expect(result).toMatchObject({
    _tag: "Failure",
    failure: {
      _tag: "ClamAVScanError",
      cause: { message: "ClamAV scan timed out after 50ms" },
    },
  });
});
