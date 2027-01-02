import "server-only";

import { Prisma } from "@prisma/client";

import { auditRow } from "@/lib/audit";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/scope";

/**
 * Making a member an admin, or an admin a member again (#129).
 *
 * The rules, each checked here and not only by what the page renders:
 *
 *   - Only an admin does it, and the action asks them for a fresh sign-in
 *     first (`requireFreshAuth`): a new admin outlives any stolen session.
 *   - Nobody changes their own role. That is also what keeps the last admin
 *     in place: every demotion is somebody else's, so the admin doing it is
 *     still there afterwards.
 *   - A suspended account is not promoted; it is restored first, on purpose.
 *   - Both directions end the person's sessions. A demoted admin must not keep
 *     the pass open in a tab; a promoted member signs in again and finds it.
 *   - A password link still open for a promoted member stops working.
 *
 * Two admins demoting each other at the same moment would otherwise leave
 * none, each check having passed before the other's write. So the change runs
 * in a transaction that first locks every admin row: the second waits, then
 * re-reads, finds the first one's change, and its actor or target is no
 * longer an admin — and is refused. The person being changed is locked with
 * them, so a suspension under way at the same moment is waited for and seen
 * too: a suspended admin would have no control on the guest list to bring them
 * back. In one order, by id, so two changes cannot wait on each other.
 *
 * The audit row is written in the same transaction, so a role never changes
 * without its `user.role_changed` row, nor the other way round.
 */

export type RoleChangeOutcome =
  | { ok: true; email: string; role: "admin" | "client" }
  | { ok: false; reason: "self" | "missing" | "suspended" | "unchanged" | "not-admin" };

export async function changeRole(actor: Actor, targetId: string, role: "admin" | "client"): Promise<RoleChangeOutcome> {
  if (targetId === actor.id) return { ok: false, reason: "self" };

  return db.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<Array<{ id: string; role: string }>>(
      Prisma.sql`SELECT "id", "role"::text FROM "user" WHERE "role" = 'admin' OR "id" = ${targetId} ORDER BY "id" FOR UPDATE`,
    );
    // The actor's own role, as of this transaction — not as of their session.
    if (!locked.some((r) => r.id === actor.id && r.role === "admin")) return { ok: false, reason: "not-admin" } as const;

    const target = await tx.user.findUnique({
      where: { id: targetId },
      select: { id: true, email: true, name: true, role: true, banned: true },
    });
    if (!target) return { ok: false, reason: "missing" } as const;
    if (target.role === role) return { ok: false, reason: "unchanged" } as const;
    if (role === "admin" && target.banned) return { ok: false, reason: "suspended" } as const;

    await tx.user.update({ where: { id: target.id }, data: { role } });
    await tx.session.deleteMany({ where: { userId: target.id } });
    // Admins get no password link from the guest list, so one sent while they
    // were a member goes. A reset row's value is the bare user id.
    if (role === "admin") await tx.verification.deleteMany({ where: { value: target.id } });
    await tx.auditEvent.create({
      data: await auditRow({
        action: "user.role_changed",
        actor,
        subject: target.email,
        detail: { forName: target.name, from: target.role, to: role },
      }),
    });
    return { ok: true, email: target.email, role } as const;
  });
}
