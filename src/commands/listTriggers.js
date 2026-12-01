import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import { EPHEMERAL } from '../constants/discordFlags.js';
import { MENTION_NONE } from '../constants/safeMentions.js';
import { NAME_INTRO_TRIGGERS } from '../constants/triggers.js';
import { DIRECTED_GREETING_PREFIXES, HELLO_TRIGGER } from '../constants/phrases.js';
import { TEXT_TRIGGERS } from '../constants/replies.js';

export const data = new SlashCommandBuilder()
	.setName('list-triggers')
	.setDescription('List static message triggers (hello, greetings, keywords)');

function formatInline(items) {
	return items.map((x) => `\`${x}\``).join(', ');
}

/**
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 */
export async function execute(interaction) {
	const textTriggers = TEXT_TRIGGERS.map((t) => t.match);

	const sections = [
		`**Hello**: exact \`${HELLO_TRIGGER}\``,
		`**Greeting joke-bot**: ${formatInline(DIRECTED_GREETING_PREFIXES)} + (mention or "joke bot")`,
		`**Name intro**: ${formatInline(NAME_INTRO_TRIGGERS)} + a name`,
		`**Keyword replies**: ${textTriggers.length} trigger${textTriggers.length === 1 ? '' : 's'} (single words: whole-word; phrases: substring)`,
	];

	const embed = new EmbedBuilder()
		.setTitle('Joke Bot — static message triggers')
		.setColor(0x57F287)
		.setDescription(sections.join('\n'))
		.addFields({
			name: 'Keyword triggers',
			value: textTriggers.map((t) => `\`${t}\``).join(' · ').slice(0, 1024) || '_None_',
		})
		.setFooter({ text: 'These are built-in chat triggers (type in chat, no slash).' });

	await interaction.reply({ embeds: [embed], flags: EPHEMERAL, allowedMentions: MENTION_NONE });
}
