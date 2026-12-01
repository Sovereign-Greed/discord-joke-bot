import { RECENT_BOT_REPLY_WINDOW_MS } from '../constants/limits.js';

/** @type {Map<string, { at: number, userId: string | null }>} */
const lastByChannel = new Map();

/**
 * Record that the bot just posted in this channel (optionally in response to a user).
 * @param {string} channelId
 * @param {string | null} [userId]
 */
export function markBotReplied(channelId, userId = null) {
	if (!channelId) {
		return;
	}
	lastByChannel.set(channelId, { at: Date.now(), userId: userId ?? null });
}

/**
 * @param {string} channelId
 * @param {string | null} [userId] if set, prefer clapbacks from the user who triggered the bot
 * @returns {boolean}
 */
export function hasRecentBotReply(channelId, userId = null) {
	if (!channelId) {
		return false;
	}
	const entry = lastByChannel.get(channelId);
	if (!entry) {
		return false;
	}
	if (Date.now() - entry.at > RECENT_BOT_REPLY_WINDOW_MS) {
		lastByChannel.delete(channelId);
		return false;
	}
	// Same user who just got a bot reply, or any user if we did not track a target
	if (userId && entry.userId && entry.userId !== userId) {
		return false;
	}
	return true;
}
