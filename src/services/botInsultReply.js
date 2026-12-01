import { INSULT_SUBSTRINGS, INSULT_WITTY_REPLIES } from '../constants/botInsults.js';
import { hasBotDeixis, isDirectedAtBot } from '../guards/directedAtBot.js';
import { hasRecentBotReply } from './recentBotReply.js';

/**
 * Strong clapbacks that can stand alone right after the bot spoke
 * (no "this bot" wording required).
 */
const RECENT_STANDALONE_INSULTS = Object.freeze([
	'not funny',
	'unfunny',
	'so mid',
	'cringe',
	'shut up',
	'stfu',
	'who asked',
	'nobody asked',
	'go away',
	'be quiet',
	'zip it',
	'shut it',
]);

/**
 * @param {string} normalized
 */
function hasInsultCue(normalized) {
	return INSULT_SUBSTRINGS.some((t) => normalized.includes(t));
}

/**
 * @param {string} normalized
 */
function hasStandaloneRecentInsult(normalized) {
	const trimmed = normalized.trim();
	// Keep standalone clapbacks short so random mid-conversation "cringe" is less likely
	if (trimmed.length > 48) {
		return false;
	}
	return RECENT_STANDALONE_INSULTS.some((t) => trimmed.includes(t));
}

/**
 * @param {import('discord.js').Message} message
 * @param {string} normalized
 * @returns {string | null}
 */
export function pickDirectedBotInsultReply(message, normalized) {
	if (!hasInsultCue(normalized) && !hasStandaloneRecentInsult(normalized)) {
		return null;
	}

	const directed = isDirectedAtBot(message, normalized);
	const recent = hasRecentBotReply(message.channelId, message.author.id);
	const deixis = hasBotDeixis(normalized);

	// Always fire when clearly aimed at the bot (@ / reply / joke-bot address)
	if (directed && hasInsultCue(normalized)) {
		return pickReply();
	}

	// Immediately after the bot posted for this user: "I hate this thing" / short clapbacks
	if (recent && (deixis || hasStandaloneRecentInsult(normalized)) && (hasInsultCue(normalized) || hasStandaloneRecentInsult(normalized))) {
		return pickReply();
	}

	return null;
}

function pickReply() {
	const idx = Math.floor(Math.random() * INSULT_WITTY_REPLIES.length);
	return INSULT_WITTY_REPLIES[idx];
}
