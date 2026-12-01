import { ChannelType, EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import { EPHEMERAL } from '../constants/discordFlags.js';
import { MENTION_NONE } from '../constants/safeMentions.js';
import { capitalizePattern } from '../services/matchDbChatTrigger.js';
import { listFriendTriggers } from '../services/friendTriggerStore.js';

export const data = new SlashCommandBuilder()
	.setName('list-patterns')
	.setDescription('List friend-trigger patterns for this server');

/**
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 */
export async function execute(interaction) {
	if (!interaction.inGuild() || interaction.channel?.type === ChannelType.DM || !interaction.guildId) {
		await interaction.reply({
			content: '`/list-patterns` only works inside a server.',
			flags: EPHEMERAL,
			allowedMentions: MENTION_NONE,
		});
		return;
	}

	await interaction.deferReply({ flags: EPHEMERAL });

	const rows = await listFriendTriggers(interaction.guildId);
	const enabled = rows.filter((r) => r.enabled);

	if (!enabled.length) {
		await interaction.editReply({
			content: 'No friend patterns for this server yet.',
			allowedMentions: MENTION_NONE,
		});
		return;
	}

	const lines = enabled.map((r) => {
		const replyLabel = r.replyCount === 1 ? '1 reply' : `${r.replyCount} replies`;
		return `• **${capitalizePattern(r.pattern)}** (\`${r.pattern}\`) — ${replyLabel}`;
	});

	const embed = new EmbedBuilder()
		.setTitle('Friend patterns')
		.setColor(0x57F287)
		.setDescription(lines.join('\n').slice(0, 4000))
		.setFooter({ text: 'Replies: /list-replies · Admins add quotes: /add-quote' });

	await interaction.editReply({ embeds: [embed], allowedMentions: MENTION_NONE });
}
