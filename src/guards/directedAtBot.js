import { BOT_ALIAS_SUBSTRINGS, BOT_DEIXIS_SUBSTRINGS } from '../constants/botInsults.js';

const BOT_ALIAS_RE = /\bjoke[- ]?bot\b|\bjokebot\b/i;
const DIRECT_ADDRESS_PREFIX_RE = /^\s*(?:hey|hi|hello|yo|ok|okay|listen)?\s*(?:joke[- ]?bot|jokebot)\b[\s,.:!?-]*/i;

/**
 * Best-effort heuristic: @mention, Discord reply-to-bot, or clear address by name.
 *
 * @param {import('discord.js').Message} message
 * @param {string} normalized lowercase content
 */
export function isDirectedAtBot(message, normalized) {
	const botId = message.client.user?.id;
	const mentioned = Boolean(botId && message.mentions.users.has(botId));
	if (mentioned) {
		return true;
	}

	if (botId && message.mentions.repliedUser?.id === botId) {
		return true;
	}

	if (!BOT_ALIAS_RE.test(normalized)) {
		return false;
	}

	if (DIRECT_ADDRESS_PREFIX_RE.test(normalized)) {
		return true;
	}

	const endsWithAlias = BOT_ALIAS_SUBSTRINGS.some((a) => normalized.trim().endsWith(a));
	if (endsWithAlias) {
		return true;
	}

	if (normalized.includes(' you ') || normalized.includes(' u ') || normalized.includes(' ur ') || normalized.includes(' you\'re ') || normalized.includes(' youre ')) {
		return true;
	}

	return false;
}

/**
 * "This thing" / "this bot" style references (no @ needed).
 * @param {string} normalized
 */
export function hasBotDeixis(normalized) {
	return BOT_DEIXIS_SUBSTRINGS.some((p) => normalized.includes(p));
}
