/**
 * Case-insensitive whole-word ban list for user-submitted quote replies.
 * Edit this list to tighten or loosen `/add-quote` moderation.
 *
 * Matching uses word boundaries so substrings inside longer words are ignored
 * unless listed as multi-word phrases (phrases are substring-checked).
 *
 * Keep entries lowercase. Do not put URLs or Discord mentions here —
 * those are blocked separately in sanitizeReply.
 */
export const RESTRICTED_LANGUAGE = Object.freeze([
	// Slurs / hate (starter set — expand as needed for your community)
	'nigger',
	'nigga',
	'faggot',
	'fag',
	'retard',
	'retarded',
	'kike',
	'spic',
	'chink',
	'tranny',
	// Extreme sexual / gore shorthand often used for harassment
	'rape',
	'rapist',
	'pedophile',
	'pedo',
	'cp',
	// Common harassment / threat phrasing
	'kill yourself',
	'kys',
]);
