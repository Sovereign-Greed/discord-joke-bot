import assert from 'node:assert/strict';
import { hasBotDeixis } from '../src/guards/directedAtBot.js';
import { pickDirectedBotInsultReply } from '../src/services/botInsultReply.js';
import { hasRecentBotReply, markBotReplied } from '../src/services/recentBotReply.js';

assert.equal(hasBotDeixis('i hate this thing'), true);
assert.equal(hasBotDeixis('i hate this bot'), true);
assert.equal(hasBotDeixis('that was mid'), false);

const channelId = 'chan-test-1';
const userId = 'user-1';
markBotReplied(channelId, userId);
assert.equal(hasRecentBotReply(channelId, userId), true);
assert.equal(hasRecentBotReply(channelId, 'other-user'), false);

/** @type {import('discord.js').Message} */
const fakeMessage = {
	channelId,
	author: { id: userId },
	client: { user: { id: 'bot-id' } },
	mentions: { users: { has: () => false }, repliedUser: null },
};

const clap = pickDirectedBotInsultReply(fakeMessage, 'i hate this thing');
assert.ok(clap && clap.length > 0, 'expected retort after recent bot reply');

const noContext = pickDirectedBotInsultReply(
	{
		...fakeMessage,
		channelId: 'chan-cold',
	},
	'i hate this thing',
);
assert.equal(noContext, null, 'no retort without recent bot reply or @');

const shortClap = pickDirectedBotInsultReply(fakeMessage, 'not funny');
assert.ok(shortClap, 'short clapback after recent reply');

console.log('bot-insult clapback checks: PASS');
