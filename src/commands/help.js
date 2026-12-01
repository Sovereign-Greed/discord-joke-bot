import { SlashCommandBuilder, EmbedBuilder } from 'discord.js';
import { EPHEMERAL } from '../constants/discordFlags.js';
import { MENTION_NONE } from '../constants/safeMentions.js';

export const data = new SlashCommandBuilder()
	.setName('help')
	.setDescription('List Joke Bot slash commands and how message triggers work');

/** Public (anyone) slash commands — one line each. */
const PUBLIC_COMMANDS = [
	['/help', 'Show this help message'],
	['/list-triggers', 'List static chat triggers (hello, greetings, keywords)'],
	['/list-patterns', 'List friend-name patterns for this server'],
	['/list-replies', 'Show all quote replies for one pattern'],
	['/cat', 'Post a random cat picture'],
	['/joke', 'Post a random one-liner joke'],
	['/roll', 'Roll dice (notation like 2d6+3; optional advantage/disadvantage)'],
	['/spell', 'Look up an SRD D&D 5e spell'],
	['/monster', 'Look up an SRD D&D 5e monster'],
];

/** Admin-only — listed separately so help stays useful for everyone. */
const ADMIN_COMMANDS = [
	['/add-quote', 'Add a quote to an existing pattern (see /list-patterns + /list-replies first)'],
	['/friend-trigger', 'Delete a pattern or one reply (delete / delete-reply)'],
	['/timer', 'Start a timer and ping someone when it ends'],
	['/check-dnd-availability', 'Post a D&D session poll and ping the Players role'],
];

const TRIGGER_LINES = [
	'Type names or phrases in chat (no slash) to fire replies.',
	'**Friends:** `/list-patterns` → type the name in chat → rotating quotes (`/list-replies`).',
	'**Keywords / hello / greetings:** see `/list-triggers`.',
	'Insult the bot right after it posts (e.g. "I hate this thing") for a clapback — @ optional.',
];

/**
 * @param {Array<[string, string]>} rows
 */
function formatCommandList(rows) {
	return rows.map(([name, desc]) => `**${name}** — ${desc}`).join('\n');
}

/**
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 */
export async function execute(interaction) {
	try {
		const embed = new EmbedBuilder()
			.setTitle('Joke Bot — help')
			.setColor(0x5865F2)
			.setDescription('Slash commands you can use in this server:')
			.addFields(
				{
					name: 'Public commands',
					value: formatCommandList(PUBLIC_COMMANDS).slice(0, 1024),
				},
				{
					name: 'Admin commands',
					value: formatCommandList(ADMIN_COMMANDS).slice(0, 1024),
				},
				{
					name: 'Message triggers (no slash)',
					value: TRIGGER_LINES.join('\n').slice(0, 1024),
				},
			)
			.setFooter({ text: 'Tip: type / to open the command menu.' });

		await interaction.reply({
			embeds: [embed],
			flags: EPHEMERAL,
			allowedMentions: MENTION_NONE,
		});
	}
	catch (err) {
		console.error('help failed:', err);
		if (!interaction.replied && !interaction.deferred) {
			await interaction.reply({
				content: [
					'**Public:** `/list-triggers` `/list-patterns` `/list-replies` `/cat` `/joke` `/roll` `/spell` `/monster`',
					'**Admin:** `/add-quote` `/friend-trigger` `/timer` `/check-dnd-availability`',
					'Message triggers: type friend names or keywords in chat — see `/list-triggers`.',
				].join('\n'),
				flags: EPHEMERAL,
				allowedMentions: MENTION_NONE,
			});
		}
	}
}
