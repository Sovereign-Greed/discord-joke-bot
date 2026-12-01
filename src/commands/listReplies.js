import { ChannelType, EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import { FRIEND_TRIGGER_PATTERN_MAX } from '../constants/limits.js';
import { EPHEMERAL } from '../constants/discordFlags.js';
import { MENTION_NONE } from '../constants/safeMentions.js';
import { capitalizePattern } from '../services/matchDbChatTrigger.js';
import {
	listFriendTriggerReplies,
	listFriendTriggers,
} from '../services/friendTriggerStore.js';

export const data = new SlashCommandBuilder()
	.setName('list-replies')
	.setDescription('List reply quotes for a friend-trigger pattern')
	.addStringOption((opt) =>
		opt
			.setName('pattern')
			.setDescription('Pattern name (see /list-patterns)')
			.setRequired(true)
			.setMinLength(3)
			.setMaxLength(FRIEND_TRIGGER_PATTERN_MAX)
			.setAutocomplete(true),
	);

/**
 * @param {import('discord.js').AutocompleteInteraction} interaction
 */
export async function autocomplete(interaction) {
	if (!interaction.inGuild() || !interaction.guildId) {
		await interaction.respond([]);
		return;
	}

	const focused = interaction.options.getFocused(true);
	if (focused.name !== 'pattern') {
		await interaction.respond([]);
		return;
	}

	try {
		const rows = await listFriendTriggers(interaction.guildId);
		const needle = String(focused.value ?? '').trim().toLowerCase();
		const choices = rows
			.filter((r) => r.enabled)
			.filter((r) => !needle || r.pattern.includes(needle))
			.slice(0, 25)
			.map((r) => ({
				name: `${capitalizePattern(r.pattern)} (${r.replyCount} replies)`.slice(0, 100),
				value: r.pattern.slice(0, FRIEND_TRIGGER_PATTERN_MAX),
			}));
		await interaction.respond(choices);
	}
	catch (err) {
		console.error('list-replies autocomplete failed:', err);
		await interaction.respond([]);
	}
}

/**
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 */
export async function execute(interaction) {
	if (!interaction.inGuild() || interaction.channel?.type === ChannelType.DM || !interaction.guildId) {
		await interaction.reply({
			content: '`/list-replies` only works inside a server.',
			flags: EPHEMERAL,
			allowedMentions: MENTION_NONE,
		});
		return;
	}

	await interaction.deferReply({ flags: EPHEMERAL });

	const pattern = interaction.options.getString('pattern', true);
	const result = await listFriendTriggerReplies(interaction.guildId, pattern);
	if (!result.ok) {
		await interaction.editReply({
			content: result.error,
			allowedMentions: MENTION_NONE,
		});
		return;
	}

	const label = capitalizePattern(result.pattern);
	if (!result.replies.length) {
		await interaction.editReply({
			content: `**${label}** has no replies yet.`,
			allowedMentions: MENTION_NONE,
		});
		return;
	}

	const lines = result.replies.map((r, i) => {
		const weightNote = r.weight !== 1 ? ` _(w${r.weight})_` : '';
		return `**${i + 1}.** ${r.replyText}${weightNote}`;
	});

	let body = lines.join('\n');
	if (body.length > 3900) {
		body = `${body.slice(0, 3890)}\n…_(truncated)_`;
	}

	const embed = new EmbedBuilder()
		.setTitle(`${label} — replies`)
		.setColor(0x5865F2)
		.setDescription(body)
		.setFooter({
			text: `${result.replies.length === 1 ? '1 reply' : `${result.replies.length} replies`} · Admins: /add-quote`,
		});

	await interaction.editReply({ embeds: [embed], allowedMentions: MENTION_NONE });
}
