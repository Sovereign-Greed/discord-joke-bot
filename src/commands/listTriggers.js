import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import { EPHEMERAL } from '../constants/discordFlags.js';
import { MENTION_NONE } from '../constants/safeMentions.js';
import { NAME_INTRO_TRIGGERS } from '../constants/triggers.js';
import { DIRECTED_GREETING_PREFIXES, HELLO_TRIGGER } from '../constants/phrases.js';
import { TEXT_TRIGGERS } from '../constants/replies.js';
import { listFriendTriggers } from '../services/friendTriggerStore.js';

export const data = new SlashCommandBuilder()
	.setName('list-triggers')
	.setDescription('List Joke Bot’s message triggers (non-slash)');

function formatInline(items) {
	return items.map((x) => `\`${x}\``).join(', ');
}

/**
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 */
export async function execute(interaction) {
	await interaction.deferReply({ flags: EPHEMERAL });

	const textTriggers = TEXT_TRIGGERS.map((t) => t.match);

	/** @type {string[]} */
	let friendPatterns = [];
	if (interaction.guildId) {
		try {
			const rows = await listFriendTriggers(interaction.guildId);
			friendPatterns = rows.filter((r) => r.enabled).map((r) => r.pattern);
		}
		catch (err) {
			console.error('list-triggers friend load failed:', err);
		}
	}

	const sections = [
		'**Slash help:** `/help` · patterns: `/list-patterns` · replies: `/list-replies`',
		`**Hello**: exact \`${HELLO_TRIGGER}\``,
		`**Greeting joke-bot**: ${formatInline(DIRECTED_GREETING_PREFIXES)} + (mention or “joke bot”)`,
		`**Name intro**: ${formatInline(NAME_INTRO_TRIGGERS)} + a name`,
		`**Friend triggers (DB)**: ${friendPatterns.length} for this server`,
		`**Keyword replies**: ${textTriggers.length} triggers (single words: whole-word; phrases: substring)`,
	];

	const embed = new EmbedBuilder()
		.setTitle('Joke Bot — message triggers')
		.setColor(0x57F287)
		.setDescription(sections.join('\n'))
		.addFields(
			{
				name: 'Friend triggers',
				value: friendPatterns.map((t) => `\`${t}\``).join(' · ').slice(0, 1024)
					|| '_None for this server — see `/list-patterns`_',
			},
			{
				name: 'Keyword triggers',
				value: textTriggers.map((t) => `\`${t}\``).join(' · ').slice(0, 1024) || '_None_',
			},
		)
		.setFooter({ text: 'Message triggers (type in chat). Slash overview: /help' });

	await interaction.editReply({ embeds: [embed], allowedMentions: MENTION_NONE });
}
