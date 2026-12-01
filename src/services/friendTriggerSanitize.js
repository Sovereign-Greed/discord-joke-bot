import {
	FRIEND_TRIGGER_PATTERN_MAX,
	FRIEND_TRIGGER_PATTERN_MIN,
	FRIEND_TRIGGER_REPLY_MAX,
} from '../constants/limits.js';
import { RESTRICTED_LANGUAGE } from '../constants/restrictedLanguage.js';

/** Letters, numbers, spaces, and light punctuation suitable for chat patterns. */
const PATTERN_RE = /^[a-z0-9]+(?:[a-z0-9 .'!?,:-]*[a-z0-9.!?])?$/i;

const ZERO_WIDTH_RE = /[\u200B-\u200D\uFEFF]/g;

/**
 * @param {string} text
 * @returns {string | null} matched term, or null if clean
 */
export function findRestrictedLanguage(text) {
	const lower = text.toLowerCase();
	for (const term of RESTRICTED_LANGUAGE) {
		const needle = term.toLowerCase().trim();
		if (!needle) {
			continue;
		}
		if (/\s/.test(needle)) {
			if (lower.includes(needle)) {
				return term;
			}
			continue;
		}
		const re = new RegExp(`\\b${needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
		if (re.test(lower)) {
			return term;
		}
	}
	return null;
}

/**
 * Lowercase + trim; used for storage and matching (always case-insensitive).
 * @param {string} raw
 * @returns {string}
 */
export function normalizePattern(raw) {
	return String(raw ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * @param {string} pattern normalized pattern
 * @returns {'KEYWORD' | 'SUBSTRING'}
 */
export function inferMatchMode(pattern) {
	return /\s/.test(pattern) ? 'SUBSTRING' : 'KEYWORD';
}

/**
 * @param {string} raw
 * @returns {{ ok: true, pattern: string, matchMode: 'KEYWORD' | 'SUBSTRING' } | { ok: false, error: string }}
 */
export function validatePattern(raw) {
	const pattern = normalizePattern(raw);
	if (pattern.length < FRIEND_TRIGGER_PATTERN_MIN) {
		return {
			ok: false,
			error: `Pattern must be at least ${FRIEND_TRIGGER_PATTERN_MIN} characters.`,
		};
	}
	if (pattern.length > FRIEND_TRIGGER_PATTERN_MAX) {
		return {
			ok: false,
			error: `Pattern must be at most ${FRIEND_TRIGGER_PATTERN_MAX} characters.`,
		};
	}
	if (!PATTERN_RE.test(pattern)) {
		return {
			ok: false,
			error: 'Pattern may only use letters, numbers, spaces, and . \' ! ? , : -',
		};
	}
	if (/https?:|discord\.gg|discord\.com/i.test(pattern)) {
		return { ok: false, error: 'Pattern cannot contain links or invites.' };
	}
	if (/@|#|`/.test(pattern)) {
		return { ok: false, error: 'Pattern cannot contain @, #, or backticks.' };
	}
	return { ok: true, pattern, matchMode: inferMatchMode(pattern) };
}

/**
 * @param {string} raw
 * @returns {{ ok: true, replyText: string } | { ok: false, error: string }}
 */
export function sanitizeReply(raw) {
	const replyText = String(raw ?? '')
		.replace(ZERO_WIDTH_RE, '')
		.split('')
		.filter((ch) => {
			const code = ch.charCodeAt(0);
			return code === 9 || code === 10 || code === 13 || (code >= 32 && code !== 127);
		})
		.join('')
		.replace(/\r\n/g, '\n')
		.replace(/\n{3,}/g, '\n\n')
		.trim();

	if (!replyText) {
		return { ok: false, error: 'Reply text cannot be empty.' };
	}
	if (replyText.length > FRIEND_TRIGGER_REPLY_MAX) {
		return {
			ok: false,
			error: `Reply must be at most ${FRIEND_TRIGGER_REPLY_MAX} characters.`,
		};
	}
	if (/@everyone|@here/i.test(replyText)) {
		return { ok: false, error: 'Reply cannot mention @everyone or @here.' };
	}
	if (/<@!?&?\d+>/.test(replyText)) {
		return { ok: false, error: 'Reply cannot contain Discord mention tags.' };
	}
	if (/discord\.gg\/|discord(?:app)?\.com\/invite\//i.test(replyText)) {
		return { ok: false, error: 'Reply cannot contain invite links.' };
	}
	if (/https?:\/\//i.test(replyText)) {
		return { ok: false, error: 'Reply cannot contain URLs.' };
	}
	// Block obvious SQL / script injection attempts (Prisma already parameterizes;
	// this is defense-in-depth for user-facing quote text).
	if (/;\s*(drop|delete|update|insert|alter|truncate|exec|union)\b/i.test(replyText)) {
		return { ok: false, error: 'Reply looks like a database command and was rejected.' };
	}
	if (/--|\b(or|and)\b\s+['"]?\d+['"]?\s*=\s*['"]?\d+/i.test(replyText)) {
		return { ok: false, error: 'Reply looks like a database command and was rejected.' };
	}

	const banned = findRestrictedLanguage(replyText);
	if (banned) {
		return {
			ok: false,
			error: 'Reply contains restricted language. Edit the quote and try again.',
		};
	}

	return { ok: true, replyText };
}
