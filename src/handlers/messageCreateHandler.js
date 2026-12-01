import {
	HELLO_TRIGGER,
	HELLO_REPLY,
	DIRECTED_GREETING_PREFIXES,
} from '../constants/phrases.js';
import {
	MESSAGE_HANDLER_RATE_MAX_PER_USER,
	MESSAGE_HANDLER_RATE_WINDOW_MS,
} from '../constants/limits.js';
import { MENTION_NONE } from '../constants/safeMentions.js';
import { isDirectedAtBot } from '../guards/directedAtBot.js';
import { pickDirectedBotInsultReply } from '../services/botInsultReply.js';
import { matchDbChatTrigger } from '../services/matchDbChatTrigger.js';
import { matchTextTriggerReply } from '../services/matchTextTrigger.js';
import { parseNameIntro } from '../services/parseNameIntro.js';
import { markBotReplied } from '../services/recentBotReply.js';
import { allowRateLimit } from '../services/simpleRateLimiter.js';

const sendOpts = { allowedMentions: MENTION_NONE };

/**
 * @param {import('discord.js').Message} message
 * @param {string} content
 */
async function sendBotReply(message, content) {
	await message.channel.send({ content, ...sendOpts });
	markBotReplied(message.channelId, message.author.id);
}

/**
 * @param {import('discord.js').Message} message
 */
export async function handleMessageCreate(message) {
	if (message.author.bot) {
		return;
	}

	if (
		!allowRateLimit(
			`msg:${message.author.id}`,
			MESSAGE_HANDLER_RATE_MAX_PER_USER,
			MESSAGE_HANDLER_RATE_WINDOW_MS,
		)
	) {
		return;
	}

	const raw = message.content;
	const normalized = raw.toLowerCase();

	if (normalized === HELLO_TRIGGER) {
		await sendBotReply(message, HELLO_REPLY);
		return;
	}

	const trimmed = normalized.trim();
	const isGreeting = DIRECTED_GREETING_PREFIXES.some((g) => trimmed === g || trimmed.startsWith(`${g} `));
	if (isGreeting && isDirectedAtBot(message, normalized)) {
		await sendBotReply(message, 'hi. i\'m here. unfortunately for everyone.');
		return;
	}

	const introName = parseNameIntro(raw);
	if (introName) {
		await sendBotReply(message, `Hello ${introName}, I'm joke-bot!`);
		return;
	}

	const insultReply = pickDirectedBotInsultReply(message, normalized);
	if (insultReply) {
		await sendBotReply(message, insultReply);
		return;
	}

	const dbReply = await matchDbChatTrigger(message.guildId, normalized);
	if (dbReply) {
		await sendBotReply(message, dbReply);
		return;
	}

	const textReply = matchTextTriggerReply(normalized);
	if (textReply) {
		await sendBotReply(message, textReply);
	}
}
