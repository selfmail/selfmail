import { PgClient } from "@selfmail/db-drizzle";
import { Effect } from "effect";
import { PermissionError } from "../errors";
import {
  isPermissionName,
  type PermissionName,
  permissionNames,
} from "../permission-names";

export interface MemberScope {
  memberId: string;
  workspaceId: string;
}

export interface PermissionRequest extends MemberScope {
  permissions: readonly PermissionName[];
}

export interface MemberPermissionRequest extends MemberScope {
  permission: PermissionName;
}

const loadMemberPermissions = Effect.fn("Permissions/loadMemberPermissions")(
  function* ({ memberId, workspaceId }: MemberScope) {
    const database = yield* PgClient;
    const result = yield* database.query.member.findFirst({
      where: { id: memberId, workspaceId },
      with: {
        workspace: { columns: { ownerId: true } },
        memberPermissions: { columns: { permissionName: true } },
        roles: {
          where: { workspaceId },
          columns: {},
          with: {
            rolePermissions: {
              columns: {},
              with: { permission: { columns: { name: true } } },
            },
          },
        },
      },
    });

    if (!result) {
      return yield* new PermissionError({
        memberId,
        workspaceId,
        reason: "member-not-found",
        message: "Member does not belong to this workspace.",
      });
    }

    const { workspace, memberPermissions, roles, ...member } = result;
    if (member.userId === workspace.ownerId) {
      return { member, permissions: new Set<PermissionName>(permissionNames) };
    }

    const directGrants = memberPermissions.map((grant) => grant.permissionName);
    const roleGrants = roles.flatMap((role) =>
      role.rolePermissions.map((grant) => grant.permission.name)
    );
    const permissions = new Set(
      [...directGrants, ...roleGrants].filter(isPermissionName)
    );

    return { member, permissions };
  }
);

const requireMemberPermissions = Effect.fn(
  "Permissions/requireMemberPermissions"
)(function* ({ memberId, workspaceId, permissions }: PermissionRequest) {
  const grants = yield* loadMemberPermissions({ memberId, workspaceId });
  const missingPermissions = [...new Set(permissions)].filter(
    (permission) => !grants.permissions.has(permission)
  );

  if (missingPermissions.length > 0) {
    return yield* new PermissionError({
      memberId,
      workspaceId,
      reason: "missing-permissions",
      message: "Member is missing required permissions.",
      missingPermissions,
    });
  }

  return grants.member;
});

export const hasPermissions = Effect.fn("Permissions/hasPermissions")(
  function* (request: PermissionRequest) {
    yield* requireMemberPermissions(request);
  }
);

export const hasMemberPermission = Effect.fn("Permissions/hasMemberPermission")(
  function* ({ permission, ...member }: MemberPermissionRequest) {
    return yield* requireMemberPermissions({
      ...member,
      permissions: [permission],
    });
  }
);

export const retrieveMemberPermissions = Effect.fn(
  "Permissions/retrieveMemberPermissions"
)(function* (member: MemberScope) {
  const { permissions } = yield* loadMemberPermissions(member);
  return [...permissions];
});
