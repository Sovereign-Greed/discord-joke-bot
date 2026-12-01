import {
	FRIEND_TRIGGER_MAX_PER_GUILD,
	FRIEND_TRIGGER_MAX_REPLIES,
} from '../constants/limits.js';
import { getPrisma } from '../db/prisma.js';
import { invalidateFriendTriggerCache } from './matchDbChatTrigger.js';
import { sanitizeReply, validatePattern } from './friendTriggerSanitize.js';

/**
 * @typedef {{ ok: true, createdTrigger: boolean, replyCount: number, pattern: string } | { ok: false, error: string }} MutateResult
 */

/**
 * Create a trigger or append a reply if the pattern already exists for this guild.
 * @param {string} guildId
 * @param {string} patternRaw
 * @param {string} replyRaw
 * @param {number} [weight]
 * @returns {Promise<MutateResult>}
 */
export async function addFriendTriggerReply(guildId, patternRaw, replyRaw, weight = 1) {
	const patternResult = validatePattern(patternRaw);
	if (!patternResult.ok) {
		return patternResult;
	}
	const replyResult = sanitizeReply(replyRaw);
	if (!replyResult.ok) {
		return replyResult;
	}
	const w = Number.isFinite(weight) && weight >= 1 ? Math.min(Math.floor(weight), 100) : 1;
	const { pattern, matchMode } = patternResult;
	const { replyText } = replyResult;
	const prisma = getPrisma();

	const existing = await prisma.discordChatTrigger.findFirst({
		where: { guildId, pattern },
		include: { replies: true },
	});

	if (existing) {
		if (existing.replies.length >= FRIEND_TRIGGER_MAX_REPLIES) {
			return {
				ok: false,
				error: `This pattern already has the max of ${FRIEND_TRIGGER_MAX_REPLIES} replies.`,
			};
		}
		const dup = existing.replies.some((r) => r.replyText === replyText);
		if (dup) {
			return { ok: false, error: 'That exact reply already exists for this pattern.' };
		}
		await prisma.discordChatTriggerReply.create({
			data: { triggerId: existing.id, replyText, weight: w },
		});
		invalidateFriendTriggerCache(guildId);
		return {
			ok: true,
			createdTrigger: false,
			replyCount: existing.replies.length + 1,
			pattern,
		};
	}

	const triggerCount = await prisma.discordChatTrigger.count({ where: { guildId } });
	if (triggerCount >= FRIEND_TRIGGER_MAX_PER_GUILD) {
		return {
			ok: false,
			error: `This server already has the max of ${FRIEND_TRIGGER_MAX_PER_GUILD} friend triggers.`,
		};
	}

	await prisma.discordChatTrigger.create({
		data: {
			guildId,
			pattern,
			matchMode,
			caseSensitive: false,
			enabled: true,
			replies: { create: [{ replyText, weight: w }] },
		},
	});
	invalidateFriendTriggerCache(guildId);
	return { ok: true, createdTrigger: true, replyCount: 1, pattern };
}

/**
 * Append a reply to an existing pattern only.
 * @param {string} guildId
 * @param {string} patternRaw
 * @param {string} replyRaw
 * @param {number} [weight]
 * @returns {Promise<MutateResult>}
 */
export async function addReplyToExisting(guildId, patternRaw, replyRaw, weight = 1) {
	const patternResult = validatePattern(patternRaw);
	if (!patternResult.ok) {
		return patternResult;
	}
	const prisma = getPrisma();
	const existing = await prisma.discordChatTrigger.findFirst({
		where: { guildId, pattern: patternResult.pattern },
		select: { id: true },
	});
	if (!existing) {
		return {
			ok: false,
			error: `No trigger found for \`${patternResult.pattern}\`. Check \`/list-patterns\` (new patterns are seeded, not created via slash).`,
		};
	}
	return addFriendTriggerReply(guildId, patternRaw, replyRaw, weight);
}

/**
 * Delete a trigger and all of its replies (row deletes only).
 * @param {string} guildId
 * @param {string} patternRaw
 * @returns {Promise<{ ok: true, pattern: string } | { ok: false, error: string }>}
 */
export async function deleteFriendTrigger(guildId, patternRaw) {
	const patternResult = validatePattern(patternRaw);
	if (!patternResult.ok) {
		return patternResult;
	}
	const { pattern } = patternResult;
	const prisma = getPrisma();
	const existing = await prisma.discordChatTrigger.findFirst({
		where: { guildId, pattern },
		select: { id: true },
	});
	if (!existing) {
		return { ok: false, error: `No trigger found for \`${pattern}\`.` };
	}
	await prisma.discordChatTrigger.delete({ where: { id: existing.id } });
	invalidateFriendTriggerCache(guildId);
	return { ok: true, pattern };
}

/**
 * Delete one reply by exact text; remove trigger if no replies remain.
 * @param {string} guildId
 * @param {string} patternRaw
 * @param {string} replyRaw
 * @returns {Promise<{ ok: true, pattern: string, triggerRemoved: boolean } | { ok: false, error: string }>}
 */
export async function deleteFriendTriggerReply(guildId, patternRaw, replyRaw) {
	const patternResult = validatePattern(patternRaw);
	if (!patternResult.ok) {
		return patternResult;
	}
	const replyResult = sanitizeReply(replyRaw);
	if (!replyResult.ok) {
		return replyResult;
	}
	const { pattern } = patternResult;
	const { replyText } = replyResult;
	const prisma = getPrisma();

	const existing = await prisma.discordChatTrigger.findFirst({
		where: { guildId, pattern },
		include: { replies: true },
	});
	if (!existing) {
		return { ok: false, error: `No trigger found for \`${pattern}\`.` };
	}

	const target = existing.replies.find((r) => r.replyText === replyText);
	if (!target) {
		return { ok: false, error: 'No reply with that exact text on this pattern.' };
	}

	if (existing.replies.length <= 1) {
		await prisma.discordChatTrigger.delete({ where: { id: existing.id } });
		invalidateFriendTriggerCache(guildId);
		return { ok: true, pattern, triggerRemoved: true };
	}

	await prisma.discordChatTriggerReply.delete({ where: { id: target.id } });
	invalidateFriendTriggerCache(guildId);
	return { ok: true, pattern, triggerRemoved: false };
}

/**
 * @param {string} guildId
 * @returns {Promise<Array<{ pattern: string, matchMode: string, replyCount: number, enabled: boolean }>>}
 */
export async function listFriendTriggers(guildId) {
	const prisma = getPrisma();
	const rows = await prisma.discordChatTrigger.findMany({
		where: { guildId },
		include: { _count: { select: { replies: true } } },
		orderBy: { pattern: 'asc' },
	});
	return rows.map((r) => ({
		pattern: r.pattern,
		matchMode: r.matchMode,
		replyCount: r._count.replies,
		enabled: r.enabled,
	}));
}

/**
 * @param {string} guildId
 * @param {string} patternRaw
 * @returns {Promise<{ ok: true, pattern: string, replies: Array<{ replyText: string, weight: number }> } | { ok: false, error: string }>}
 */
export async function listFriendTriggerReplies(guildId, patternRaw) {
	const patternResult = validatePattern(patternRaw);
	if (!patternResult.ok) {
		return patternResult;
	}
	const { pattern } = patternResult;
	const prisma = getPrisma();
	const existing = await prisma.discordChatTrigger.findFirst({
		where: { guildId, pattern },
		include: {
			replies: {
				select: { replyText: true, weight: true },
				orderBy: { createdAt: 'asc' },
			},
		},
	});
	if (!existing) {
		return {
			ok: false,
			error: `No pattern \`${pattern}\` for this server. Check \`/list-patterns\`.`,
		};
	}
	return {
		ok: true,
		pattern,
		replies: existing.replies.map((r) => ({
			replyText: r.replyText,
			weight: r.weight,
		})),
	};
}
