import { SlashCommandBuilder, EmbedBuilder } from 'discord.js';
import { EPHEMERAL } from '../constants/discordFlags.js';
import { MENTION_NONE } from '../constants/safeMentions.js';

export const data = new SlashCommandBuilder()
	.setName('help')
	.setDescription('List Joke Bot slash commands and how message triggers work');

/** Curated help — stays in sync with registered commands (not a raw Discord API dump). */
const COMMAND_LINES = [
	'**Anyone**',
	'`/help` — this message',
	'`/list-triggers` — message triggers overview (hello, keywords, friends)',
	'`/list-patterns` — friend-name patterns for this server',
	'`/list-replies` — all quote replies for one pattern',
	'`/cat` · `/joke` · `/roll` · `/spell` · `/monster`',
	'',
	'**Admins**',
	'`/add-quote` — add a quote to an existing pattern (see `/list-patterns` + `/list-replies` first)',
	'`/friend-trigger delete` / `delete-reply` — remove a pattern or one reply',
	'`/timer` — ping someone when a timer ends',
	'`/check-dnd-availability` — D&D session poll + Players role ping',
];

const TRIGGER_LINES = [
	'Type names/phrases in chat (no slash) to fire replies.',
	'Friend names: `/list-patterns` → chat the name → rotating quotes from `/list-replies`.',
	'Other keywords: see `/list-triggers`.',
	'Insult the bot right after it replies (e.g. “I hate this thing”) for a clapback — `@` optional.',
];

/**
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 */
export async function execute(interaction) {
	const embed = new EmbedBuilder()
		.setTitle('Joke Bot — help')
		.setColor(0x5865F2)
		.setDescription(COMMAND_LINES.join('\n'))
		.addFields({
			name: 'Message triggers',
			value: TRIGGER_LINES.join('\n'),
		})
		.setFooter({ text: 'Tip: type / to open the command menu.' });

	await interaction.reply({ embeds: [embed], flags: EPHEMERAL, allowedMentions: MENTION_NONE });
}
