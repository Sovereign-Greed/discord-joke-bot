import { ChannelType, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import {
	FRIEND_TRIGGER_MUTATE_COOLDOWN_MS,
	FRIEND_TRIGGER_REPLY_MAX,
	FRIEND_TRIGGER_PATTERN_MAX,
} from '../constants/limits.js';
import { EPHEMERAL } from '../constants/discordFlags.js';
import { MENTION_NONE } from '../constants/safeMentions.js';
import { isAdminMember } from '../guards/admin.js';
import { tryConsumeCooldown } from '../services/commandCooldown.js';
import {
	deleteFriendTrigger,
	deleteFriendTriggerReply,
} from '../services/friendTriggerStore.js';

/**
 * Admin cleanup only. Creating patterns / appending quotes is done via seed + `/add-quote`.
 * Browse with `/list-patterns` and `/list-replies` (not this command).
 */
export const data = new SlashCommandBuilder()
	.setName('friend-trigger')
	.setDescription('Admin: delete friend-trigger patterns or replies')
	.setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
	.addSubcommand((sub) =>
		sub
			.setName('delete')
			.setDescription('Delete a pattern and all of its replies')
			.addStringOption((opt) =>
				opt
					.setName('pattern')
					.setDescription('Pattern to remove')
					.setRequired(true)
					.setMinLength(3)
					.setMaxLength(FRIEND_TRIGGER_PATTERN_MAX),
			),
	)
	.addSubcommand((sub) =>
		sub
			.setName('delete-reply')
			.setDescription('Delete one reply; removes the pattern if it was the last reply')
			.addStringOption((opt) =>
				opt
					.setName('pattern')
					.setDescription('Pattern that owns the reply')
					.setRequired(true)
					.setMinLength(3)
					.setMaxLength(FRIEND_TRIGGER_PATTERN_MAX),
			)
			.addStringOption((opt) =>
				opt
					.setName('reply')
					.setDescription('Exact reply text to remove')
					.setRequired(true)
					.setMinLength(1)
					.setMaxLength(FRIEND_TRIGGER_REPLY_MAX),
			),
	);

/**
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 */
async function requireGuildAdmin(interaction) {
	if (!interaction.inGuild() || interaction.channel?.type === ChannelType.DM || !interaction.guildId) {
		await interaction.reply({
			content: 'Friend triggers only work inside a server.',
			flags: EPHEMERAL,
			allowedMentions: MENTION_NONE,
		});
		return null;
	}
	if (!isAdminMember(interaction)) {
		await interaction.reply({
			content: 'Restricted: only admins can manage friend triggers.',
			flags: EPHEMERAL,
			allowedMentions: MENTION_NONE,
		});
		return null;
	}
	return interaction.guildId;
}

/**
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 * @param {string} guildId
 */
function consumeMutateCooldown(interaction, guildId) {
	const cd = tryConsumeCooldown(
		`${guildId}:${interaction.user.id}:friend-trigger`,
		FRIEND_TRIGGER_MUTATE_COOLDOWN_MS,
	);
	if (!cd.ok) {
		const secs = Math.ceil(cd.retryAfterMs / 1000);
		return `Slow down — try again in **${secs}s**.`;
	}
	return null;
}

/**
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 */
export async function execute(interaction) {
	const guildId = await requireGuildAdmin(interaction);
	if (!guildId) {
		return;
	}

	const cooldownMsg = consumeMutateCooldown(interaction, guildId);
	if (cooldownMsg) {
		await interaction.reply({
			content: cooldownMsg,
			flags: EPHEMERAL,
			allowedMentions: MENTION_NONE,
		});
		return;
	}

	await interaction.deferReply({ flags: EPHEMERAL });

	const sub = interaction.options.getSubcommand();

	if (sub === 'delete') {
		const pattern = interaction.options.getString('pattern', true);
		const result = await deleteFriendTrigger(guildId, pattern);
		if (!result.ok) {
			await interaction.editReply({ content: result.error, allowedMentions: MENTION_NONE });
			return;
		}
		console.log(
			`friend-trigger delete guild=${guildId} user=${interaction.user.id} pattern=${result.pattern}`,
		);
		await interaction.editReply({
			content: `Deleted trigger \`${result.pattern}\` and all of its replies.`,
			allowedMentions: MENTION_NONE,
		});
		return;
	}

	if (sub === 'delete-reply') {
		const pattern = interaction.options.getString('pattern', true);
		const reply = interaction.options.getString('reply', true);
		const result = await deleteFriendTriggerReply(guildId, pattern, reply);
		if (!result.ok) {
			await interaction.editReply({ content: result.error, allowedMentions: MENTION_NONE });
			return;
		}
		console.log(
			`friend-trigger delete-reply guild=${guildId} user=${interaction.user.id} pattern=${result.pattern} triggerRemoved=${result.triggerRemoved}`,
		);
		await interaction.editReply({
			content: result.triggerRemoved
				? `Removed the last reply; deleted trigger \`${result.pattern}\`.`
				: `Removed one reply from \`${result.pattern}\`.`,
			allowedMentions: MENTION_NONE,
		});
		return;
	}

	await interaction.editReply({
		content: 'Unknown subcommand. Browse with `/list-patterns` / `/list-replies`; add quotes with `/add-quote`.',
		allowedMentions: MENTION_NONE,
	});
}
