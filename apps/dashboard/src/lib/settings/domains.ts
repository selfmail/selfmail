import crypto from "node:crypto";
import { BullMQLive } from "@selfmail/bullmq";
import { db } from "@selfmail/db";
import { db as drizzle, schema } from "@selfmail/db-drizzle";
import {
	addDomainToQueue,
	verifyDomainRecordsExternal,
} from "@selfmail/domain-in-queue";
import { permissions } from "@selfmail/permissions";
import { createServerFn } from "@tanstack/react-start";
import { and, eq } from "drizzle-orm";
import { Effect } from "effect";
import z from "zod";
import { authMiddleware } from "#/utils/auth";
export const getWorkspaceDomains = createServerFn({
	method: "GET",
})
	.validator(
		z.object({
			workspaceId: z.string(),
			memberId: z.string(),
		}),
	)
	.middleware([authMiddleware])
	.handler(async ({ context: { user }, data: { memberId, workspaceId } }) => {
		// Check whether the member exists
		await db.member.findUniqueOrThrow({
			where: {
				id: memberId,
				workspaceId,
				userId: user.id,
			},
		});

		const p = await permissions({
			memberId,
			workspaceId,
			permissions: ["domains:add", "domains:delete", "domains:update"],
		});

		const domains = await drizzle.query.domain.findMany({
			where: {
				workspaceId,
			},
		});

		return {
			canDeleteDomains: p.includes("domains:delete"),
			canAddDomains: p.includes("domains:add"),
			canUpdateDomains: p.includes("domains:update"),

			domains,
		};
	});

export const addNewDomain = createServerFn({
	method: "POST",
})
	.middleware([authMiddleware])
	.validator(
		z.object({
			domain: z.string().regex(z.regexes.domain),
			workspaceId: z.string(),
			memberId: z.string(),
		}),
	)
	.handler(
		async ({ data: { domain, memberId, workspaceId }, context: { user } }) => {
			const member = await db.member.findUnique({
				where: {
					id: memberId,
					userId: user.id,
					workspaceId,
				},
			});

			if (!member) {
				throw new Error("Member not found");
			}

			// Check permissions
			const p = await permissions({
				memberId: member.id,
				workspaceId,
				permissions: ["domains:add"],
			});

			if (!p.includes("domains:add")) {
				throw new Error("You do not have permission to add domains");
			}

			// Check whether domain is already part of a workspace
			const existingDomain = await drizzle.query.domain.findFirst({
				where: { domain },
				columns: { id: true },
			});

			if (existingDomain) {
				throw new Error("Domain already exists in this workspace");
			}

			const verificationToken = `sd_${crypto.randomBytes(32).toString("base64url")}`;

			const tokenHash = crypto
				.createHash("sha256")
				.update(verificationToken)
				.digest("hex");

			const [newDomain] = await drizzle
				.insert(schema.domain)
				.values({ domain, workspaceId, verificationToken: tokenHash })
				.returning({ id: schema.domain.id });

			if (!newDomain) {
				throw new Error("Could not create domain");
			}

			// The domain is already saved and can still be verified manually.
			await Effect.runPromise(
				addDomainToQueue(newDomain.id).pipe(
					Effect.provide(BullMQLive),
					Effect.timeout("5 seconds"),
					Effect.catch((error) =>
						Effect.logError("Could not queue domain check", {
							domainId: newDomain.id,
							reason: error._tag,
						}),
					),
				),
			);

			return {
				token: verificationToken,
				domain,
			};
		},
	);

export const removeDomain = createServerFn({
	method: "POST",
})
	.middleware([authMiddleware])
	.validator(
		z.object({
			domainId: z.string(),
			workspaceId: z.string(),
			memberId: z.string(),
		}),
	)
	.handler(
		async ({
			data: { domainId, workspaceId, memberId },
			context: { user },
		}) => {
			const member = await db.member.findUnique({
				where: {
					id: memberId,
					userId: user.id,
					workspaceId,
				},
			});

			if (!member) {
				throw new Error("Member not found");
			}

			// Check permissions
			const p = await permissions({
				memberId: member.id,
				workspaceId,
				permissions: ["domains:delete"],
			});

			if (!p.includes("domains:delete")) {
				throw new Error("You do not have permission to delete domains");
			}

			const [deleted] = await drizzle
				.delete(schema.domain)
				.where(
					and(
						eq(schema.domain.id, domainId),
						eq(schema.domain.workspaceId, workspaceId),
					),
				)
				.returning({ id: schema.domain.id });

			if (!deleted) {
				throw new Error("Domain not found");
			}

			return { success: true };
		},
	);

export const verifyDomain = createServerFn({
	method: "POST",
})
	.middleware([authMiddleware])
	.validator(
		z.object({
			domainId: z.string(),
			workspaceId: z.string(),
			memberId: z.string(),
		}),
	)
	.handler(
		async ({
			data: { domainId, workspaceId, memberId },
			context: { user },
		}) => {
			const member = await db.member.findUnique({
				where: {
					id: memberId,
					userId: user.id,
					workspaceId,
				},
			});

			if (!member) {
				throw new Error("Member not found");
			}

			// Check permissions
			const p = await permissions({
				memberId: member.id,
				workspaceId,
				permissions: ["domains:update"],
			});

			if (!p.includes("domains:update")) {
				throw new Error("You do not have permission to verify domains");
			}

			// Check whether domain exists
			const existingDomain = await drizzle.query.domain.findFirst({
				columns: { id: true, domain: true, verificationToken: true },
				where: {
					id: domainId,
					workspaceId,
					verified: false,
				},
			});

			if (!existingDomain) {
				throw new Error("Domain not found or already verified");
			}

			const verificationResult = await verifyDomainRecordsExternal({
				domain: existingDomain,
				verificationToken: existingDomain.verificationToken,
			});

			if (!verificationResult.verified) {
				const invalidRecords = Object.entries(verificationResult.records)
					.filter(([, record]) => !record.valid)
					.map(
						([name, record]) =>
							`${name.toUpperCase()} (${record.hostname}): ${record.error ?? `expected ${record.expected}; found ${JSON.stringify(record.actual)}`}`,
					);
				throw new Error(
					`Domain verification failed. ${invalidRecords.join("; ")}`,
				);
			}

			const [verified] = await drizzle
				.update(schema.domain)
				.set({ verified: true, verifiedAt: new Date() })
				.where(
					and(
						eq(schema.domain.id, domainId),
						eq(schema.domain.workspaceId, workspaceId),
						eq(schema.domain.verified, false),
					),
				)
				.returning({ id: schema.domain.id });

			if (!verified) {
				throw new Error("Domain not found or already verified");
			}

			return { success: true };
		},
	);
