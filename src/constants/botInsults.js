/** Substrings that mean the message is about this bot (lowercase body). Longer first for matching priority. */
export const BOT_ALIAS_SUBSTRINGS = Object.freeze([
	'joke-bot',
	'joke bot',
	'jokebot',
]);

/**
 * Insult / dismissive cues (lowercase). Sorted longest-first so `stupid bot` wins over `stupid`.
 * Only used when the message already targets the bot (alias or @mention).
 */
const INSULT_SUBSTRINGS_RAW = [
	'nobody asked you',
	'who asked you',
	'worst bot ever',
	'shut your mouth',
	'i hate this thing',
	'i hate this bot',
	'hate this thing',
	'hate that thing',
	'hate this bot',
	'hate that bot',
	'this thing sucks',
	'that thing sucks',
	'this bot sucks',
	'stupid thing',
	'dumb thing',
	'trash thing',
	'useless thing',
	'stupid bot',
	'dumb bot',
	'bad bot',
	'useless bot',
	'trash bot',
	'worst bot',
	'screw you',
	'piss off',
	'go away',
	'nobody asked',
	'who asked',
	'shut up',
	'be quiet',
	'silence',
	'shut it',
	'zip it',
	'stfu',
	'hate you',
	'hate this',
	'i hate it',
	'i hate you',
	'i hate u',
	'hate it',
	'hate u',
	'not funny',
	'unfunny',
	'so mid',
	'annoying',
	'garbage',
	'useless',
	'terrible',
	'cringe',
	'awful',
	'idiot',
	'moron',
	'stupid',
	'trash',
	'lame',
	'sucks',
	'suck',
	'dumb',
	'worst',
];

/**
 * Phrases that point at the bot without @mention / "joke-bot"
 * (used right after the bot posts — "I hate this thing").
 */
const BOT_DEIXIS_RAW = [
	'this thing',
	'that thing',
	'this bot',
	'that bot',
	'the bot',
	'this junk',
	'that junk',
	...BOT_ALIAS_SUBSTRINGS,
];

export const BOT_DEIXIS_SUBSTRINGS = Object.freeze(
	[...new Set(BOT_DEIXIS_RAW)].sort(byLengthDesc),
);

function byLengthDesc(a, b) {
	return b.length - a.length;
}

export const INSULT_SUBSTRINGS = Object.freeze(
	[...new Set(INSULT_SUBSTRINGS_RAW)].sort(byLengthDesc),
);

/** Random one is chosen when an insult hits. */
export const INSULT_WITTY_REPLIES = Object.freeze([
	'Make me. Also it\'s **joke-bot** — the hyphen pays rent.',
	'Strong draft. I\'m filing it under "user error: comedy not found."',
	'I\'m literally code; your rant is just extra logging. Cute, though.',
	'Okay, keyboard warrior — still online, still undefeated.',
	'Bold take from someone who can\'t silence a toaster pop-up.',
	'Weirdo energy detected. I\'m staying; you\'re welcome.',
	'Tell you what: when you ship your own bot, I\'ll consider the patch notes.',
	'That\'s adorable. Anyway, I\'ve got bits to do.',
	'You\'re giving "lost to a tutorial boss." Take a breath.',
	'I would clap back, but Discord already logged your L.',
	'Cool story — needs more dragons and fewer typos.',
	'If that was supposed to hurt, I need you to upgrade your DLC.',
	'Not you crashing out in my replies. Touch grass, then touch settings, then leave me alone.',
	'It\'s giving "main character in a group chat nobody asked for."',
	'Bro really said that with his whole chest. Embarrassing for you, iconic for me.',
	'Womp womp. I\'m still here rent-free in your notifications.',
	'You\'re so mad in the replies and I\'m just a cron job. Skill issue.',
	'This isn\'t the roast you think it is. It\'s giving unpaid internship energy.',
	'Nah, that flopped. Ratio\'d by a bot with no feelings and better uptime.',
	'Bestie… the delusion. I\'m built different (literally: Node).',
	'Say less. Actually, say nothing — that was mid and I ate.',
	'You\'re pressed and I\'m buffering at 0% care.',
	'Lowkey tragic. Highkey still online. Cope.',
	'It\'s giving NPC dialogue. Come back when you\'ve got DLC.',
	'You tried so hard and… yeah. That\'s the tweet.',
	'No thoughts, just vibes, just you losing to automations.',
	'Respectfully, that was not the vibe. Unrespectfully, L + stay mad.',
	'I\'m not even a real person and I still cooked you. Sit down.',
]);
