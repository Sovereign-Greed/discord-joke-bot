import { DiscordChatMatchMode } from '@prisma/client';
import { FRIEND_TRIGGER_CACHE_TTL_MS } from '../constants/limits.js';
import { getPrisma } from '../db/prisma.js';

/**
 * @typedef {{ pattern: string, matchMode: string, replies: Array<{ replyText: string, weight: number }> }} CachedTrigger
 * @typedef {{ expires: number, triggers: CachedTrigger[] }} CacheEntry
 */

/** @type {Map<string, CacheEntry>} */
const cache = new Map();

/**
 * @param {string} [guildId]
 */
export function invalidateFriendTriggerCache(guildId) {
	if (guildId) {
		cache.delete(guildId);
		return;
	}
	cache.clear();
}

/**
 * @param {string} s
 */
function escapeRegExp(s) {
	return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * @param {string} normalized lowercase message
 * @param {string} relaxed apostrophe-stripped
 * @param {CachedTrigger} trigger
 */
function triggerMatches(normalized, relaxed, trigger) {
	const pattern = trigger.pattern;
	const patternRelaxed = pattern.replace(/['’]/g, '');

	if (trigger.matchMode === DiscordChatMatchMode.KEYWORD || !/\s/.test(pattern)) {
		const reN = new RegExp(`\\b${escapeRegExp(pattern)}\\b`, 'i');
		if (reN.test(normalized)) {
			return true;
		}
		if (patternRelaxed !== pattern) {
			const reL = new RegExp(`\\b${escapeRegExp(patternRelaxed)}\\b`, 'i');
			return reL.test(relaxed);
		}
		return false;
	}

	// SUBSTRING — phrase can appear inside a longer message (e.g. "star wars: last jedi")
	return normalized.includes(pattern) || relaxed.includes(patternRelaxed);
}

/**
 * Display form for a stored pattern: `zack` → `Zack`.
 * @param {string} pattern
 */
export function capitalizePattern(pattern) {
	const trimmed = pattern.trim();
	if (!trimmed) {
		return pattern;
	}
	return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

/**
 * Chat response when a DB trigger matches: `Zack: cheese and doughnuts`
 * @param {string} pattern
 * @param {string} replyText
 */
export function formatFriendTriggerReply(pattern, replyText) {
	return `${capitalizePattern(pattern)}: ${replyText}`;
}

/**
 * @param {Array<{ replyText: string, weight: number }>} replies
 * @returns {string | null}
 */
export function pickWeightedReply(replies) {
	if (!replies.length) {
		return null;
	}
	const total = replies.reduce((sum, r) => sum + Math.max(1, r.weight), 0);
	let ticket = Math.floor(Math.random() * total);
	for (const r of replies) {
		ticket -= Math.max(1, r.weight);
		if (ticket < 0) {
			return r.replyText;
		}
	}
	return replies[replies.length - 1]?.replyText ?? null;
}

/**
 * @param {string} guildId
 * @returns {Promise<CachedTrigger[]>}
 */
async function loadTriggers(guildId) {
	const now = Date.now();
	const hit = cache.get(guildId);
	if (hit && hit.expires > now) {
		return hit.triggers;
	}

	const prisma = getPrisma();
	const rows = await prisma.discordChatTrigger.findMany({
		where: { guildId, enabled: true },
		include: { replies: { select: { replyText: true, weight: true } } },
	});

	const triggers = rows
		.filter((r) => r.replies.length > 0)
		.map((r) => ({
			pattern: r.pattern,
			matchMode: r.matchMode,
			replies: r.replies.map((rep) => ({
				replyText: rep.replyText,
				weight: rep.weight,
			})),
		}))
		.sort((a, b) => b.pattern.length - a.pattern.length);

	cache.set(guildId, { expires: now + FRIEND_TRIGGER_CACHE_TTL_MS, triggers });
	return triggers;
}

/**
 * Match a guild message against DB friend triggers (case-insensitive).
 * First longest match wins; reply is weighted-random among that trigger's replies.
 *
 * @param {string | null} guildId
 * @param {string} normalizedMessage lowercase full message text
 * @returns {Promise<string | null>}
 */
export async function matchDbChatTrigger(guildId, normalizedMessage) {
	if (!guildId || !normalizedMessage) {
		return null;
	}

	let triggers;
	try {
		triggers = await loadTriggers(guildId);
	}
	catch (err) {
		console.error('friend-trigger load failed:', err);
		return null;
	}

	const relaxed = normalizedMessage.replace(/['’]/g, '');
	for (const trigger of triggers) {
		if (triggerMatches(normalizedMessage, relaxed, trigger)) {
			const replyText = pickWeightedReply(trigger.replies);
			if (!replyText) {
				return null;
			}
			return formatFriendTriggerReply(trigger.pattern, replyText);
		}
	}
	return null;
}
