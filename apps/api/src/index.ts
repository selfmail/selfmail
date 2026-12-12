import { Hono } from "hono";
import { secureHeaders } from "hono/secure-headers";
import { paymentRuntime, payments } from "./payments";

const app = new Hono();
app.use("*", secureHeaders());

app.get("/health", (context) => context.json({ status: "ok" }));
app.route("/payments", payments);

// Graceful shutdown
if (import.meta.main) {
  const shutdown = async () => {
    await paymentRuntime.dispose();
    process.exit(0);
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

export default app;
