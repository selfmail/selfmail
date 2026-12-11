import { PgClient } from "@selfmail/db-drizzle";
import { Effect } from "effect";
import { NotFoundError } from "../errors";

export const retrieveWorkspace = Effect.fn("payments/retrieveWorkspace")(
  function* (workspaceId: string) {
    const db = yield* PgClient;

    const workspace = yield* db.query.workspace
      .findFirst({ where: { id: workspaceId } })
      .pipe(
        Effect.retry({
          times: 3,
        })
      );

    if (!workspace) {
      return yield* new NotFoundError({
        message: "Workspace not found",
      });
    }

    return workspace;
  }
);
