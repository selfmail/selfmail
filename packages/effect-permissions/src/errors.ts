import { Data } from "effect";
import type { PermissionName } from "./permission-names";

export class PermissionError extends Data.TaggedError("PermissionError")<{
  memberId: string;
  workspaceId: string;
  reason: "member-not-found" | "missing-permissions";
  message: string;
  missingPermissions?: readonly PermissionName[];
}> {}
