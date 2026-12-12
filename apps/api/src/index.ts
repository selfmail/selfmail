import { Hono } from "hono";
import { paymentRuntime, payments } from "./payments";

const app = new Hono();

app.get("/health", (context) => context.json({ status: "ok" }));
app.route("/payments", payments);

if (import.meta.main) {
  const shutdown = async () => {
    await paymentRuntime.dispose();
    process.exit(0);
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

export default app;
