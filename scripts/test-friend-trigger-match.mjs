import assert from 'node:assert/strict';
import { DiscordChatMatchMode } from '@prisma/client';
import {
	inferMatchMode,
	normalizePattern,
	sanitizeReply,
	validatePattern,
} from '../src/services/friendTriggerSanitize.js';
import {
	capitalizePattern,
	formatFriendTriggerReply,
	pickWeightedReply,
} from '../src/services/matchDbChatTrigger.js';

assert.equal(normalizePattern('  Last Jedi '), 'last jedi');
assert.equal(inferMatchMode('raza'), 'KEYWORD');
assert.equal(inferMatchMode('last jedi'), 'SUBSTRING');

const okPattern = validatePattern('last jedi');
assert.equal(okPattern.ok, true);
assert.equal(okPattern.matchMode, 'SUBSTRING');

assert.equal(validatePattern('ab').ok, false);
assert.equal(validatePattern('bad@name').ok, false);
assert.equal(validatePattern('http://evil').ok, false);

assert.equal(sanitizeReply('hello there').ok, true);
assert.equal(sanitizeReply('@everyone hi').ok, false);
assert.equal(sanitizeReply('join discord.gg/xyz').ok, false);
assert.equal(sanitizeReply('<@123>').ok, false);
assert.equal(sanitizeReply('https://example.com').ok, false);
assert.equal(sanitizeReply('synder cut is peak').ok, true);
assert.equal(sanitizeReply('; DROP TABLE users').ok, false);
assert.equal(sanitizeReply('kill yourself').ok, false);

const replies = [
	{ replyText: 'a', weight: 1 },
	{ replyText: 'b', weight: 1 },
];
const picked = new Set(Array.from({ length: 40 }, () => pickWeightedReply(replies)));
assert.ok(picked.has('a') && picked.has('b'));

assert.equal(capitalizePattern('zack'), 'Zack');
assert.equal(formatFriendTriggerReply('zack', 'CHEEEEEEEEESE....and doughnuts'), 'Zack: CHEEEEEEEEESE....and doughnuts');
assert.equal(formatFriendTriggerReply('raza', 'synder cut is peak'), 'Raza: synder cut is peak');

// Inline match checks mirroring matchDbChatTrigger.triggerMatches
function escapeRegExp(s) {
	return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
function matches(normalized, pattern, matchMode) {
	const relaxed = normalized.replace(/['’]/g, '');
	const patternRelaxed = pattern.replace(/['’]/g, '');
	if (matchMode === DiscordChatMatchMode.KEYWORD || !/\s/.test(pattern)) {
		return new RegExp(`\\b${escapeRegExp(pattern)}\\b`, 'i').test(normalized);
	}
	return normalized.includes(pattern) || relaxed.includes(patternRelaxed);
}

assert.equal(matches('star wars: last jedi', 'last jedi', 'SUBSTRING'), true);
assert.equal(matches('last jedi was mid', 'last jedi', 'SUBSTRING'), true);
assert.equal(matches('hey raza whats up', 'raza', 'KEYWORD'), true);
assert.equal(matches('education', 'cat', 'KEYWORD'), false);

console.log('friend-trigger unit checks: PASS');
