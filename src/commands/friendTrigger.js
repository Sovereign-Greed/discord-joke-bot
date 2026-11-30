import { ChannelType, SlashCommandBuilder } from 'discord.js';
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
	addFriendTriggerReply,
	addReplyToExisting,
	deleteFriendTrigger,
	deleteFriendTriggerReply,
	listFriendTriggers,
} from '../services/friendTriggerStore.js';

export const data = new SlashCommandBuilder()
	.setName('friend-trigger')
	.setDescription('Manage per-server friend chat triggers (admin)')
	.addSubcommand((sub) =>
		sub
			.setName('add')
			.setDescription('Create a pattern or append a reply if it already exists')
			.addStringOption((opt) =>
				opt
					.setName('pattern')
					.setDescription('Text to match inside messages (case-insensitive)')
					.setRequired(true)
					.setMinLength(3)
					.setMaxLength(FRIEND_TRIGGER_PATTERN_MAX),
			)
			.addStringOption((opt) =>
				opt
					.setName('reply')
					.setDescription('Reply text when the pattern matches')
					.setRequired(true)
					.setMinLength(1)
					.setMaxLength(FRIEND_TRIGGER_REPLY_MAX),
			)
			.addIntegerOption((opt) =>
				opt
					.setName('weight')
					.setDescription('Relative weight for this reply (default 1)')
					.setRequired(false)
					.setMinValue(1)
					.setMaxValue(100),
			),
	)
	.addSubcommand((sub) =>
		sub
			.setName('add-reply')
			.setDescription('Add another reply to an existing pattern')
			.addStringOption((opt) =>
				opt
					.setName('pattern')
					.setDescription('Existing pattern')
					.setRequired(true)
					.setMinLength(3)
					.setMaxLength(FRIEND_TRIGGER_PATTERN_MAX),
			)
			.addStringOption((opt) =>
				opt
					.setName('reply')
					.setDescription('Additional reply text')
					.setRequired(true)
					.setMinLength(1)
					.setMaxLength(FRIEND_TRIGGER_REPLY_MAX),
			)
			.addIntegerOption((opt) =>
				opt
					.setName('weight')
					.setDescription('Relative weight for this reply (default 1)')
					.setRequired(false)
					.setMinValue(1)
					.setMaxValue(100),
			),
	)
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
	)
	.addSubcommand((sub) =>
		sub.setName('list').setDescription('List friend triggers for this server'),
	);

/**
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 */
async function requireGuildAdmin(interaction) {
	if (!interaction.inGuild() || interaction.channel?.type === ChannelType.DM) {
		await interaction.reply({
			content: 'Friend triggers only work inside a server.',
			flags: EPHEMERAL,
			allowedMentions: MENTION_NONE,
		});
		return null;
	}
	const guildId = interaction.guildId;
	if (!guildId) {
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
	return guildId;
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

	const sub = interaction.options.getSubcommand();

	if (sub === 'list') {
		const rows = await listFriendTriggers(guildId);
		if (!rows.length) {
			await interaction.reply({
				content: 'No friend triggers for this server yet. Use `/friend-trigger add`.',
				flags: EPHEMERAL,
				allowedMentions: MENTION_NONE,
			});
			return;
		}
		const lines = rows.map(
			(r) =>
				`\`${r.pattern}\` · ${r.matchMode.toLowerCase()} · ${r.replyCount} reply${r.replyCount === 1 ? '' : 'ies'}${r.enabled ? '' : ' · disabled'}`,
		);
		await interaction.reply({
			content: `**Friend triggers** (${rows.length})\n${lines.join('\n')}`.slice(0, 1900),
			flags: EPHEMERAL,
			allowedMentions: MENTION_NONE,
		});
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

	if (sub === 'add') {
		const pattern = interaction.options.getString('pattern', true);
		const reply = interaction.options.getString('reply', true);
		const weight = interaction.options.getInteger('weight') ?? 1;
		const result = await addFriendTriggerReply(guildId, pattern, reply, weight);
		if (!result.ok) {
			await interaction.reply({
				content: result.error,
				flags: EPHEMERAL,
				allowedMentions: MENTION_NONE,
			});
			return;
		}
		console.log(
			`friend-trigger add guild=${guildId} user=${interaction.user.id} pattern=${result.pattern} created=${result.createdTrigger}`,
		);
		await interaction.reply({
			content: result.createdTrigger
				? `Created trigger \`${result.pattern}\` with 1 reply.`
				: `Added a reply to \`${result.pattern}\` (now ${result.replyCount} replies).`,
			flags: EPHEMERAL,
			allowedMentions: MENTION_NONE,
		});
		return;
	}

	if (sub === 'add-reply') {
		const pattern = interaction.options.getString('pattern', true);
		const reply = interaction.options.getString('reply', true);
		const weight = interaction.options.getInteger('weight') ?? 1;
		const result = await addReplyToExisting(guildId, pattern, reply, weight);
		if (!result.ok) {
			await interaction.reply({
				content: result.error,
				flags: EPHEMERAL,
				allowedMentions: MENTION_NONE,
			});
			return;
		}
		console.log(
			`friend-trigger add-reply guild=${guildId} user=${interaction.user.id} pattern=${result.pattern}`,
		);
		await interaction.reply({
			content: `Added a reply to \`${result.pattern}\` (now ${result.replyCount} replies).`,
			flags: EPHEMERAL,
			allowedMentions: MENTION_NONE,
		});
		return;
	}

	if (sub === 'delete') {
		const pattern = interaction.options.getString('pattern', true);
		const result = await deleteFriendTrigger(guildId, pattern);
		if (!result.ok) {
			await interaction.reply({
				content: result.error,
				flags: EPHEMERAL,
				allowedMentions: MENTION_NONE,
			});
			return;
		}
		console.log(
			`friend-trigger delete guild=${guildId} user=${interaction.user.id} pattern=${result.pattern}`,
		);
		await interaction.reply({
			content: `Deleted trigger \`${result.pattern}\` and all of its replies.`,
			flags: EPHEMERAL,
			allowedMentions: MENTION_NONE,
		});
		return;
	}

	if (sub === 'delete-reply') {
		const pattern = interaction.options.getString('pattern', true);
		const reply = interaction.options.getString('reply', true);
		const result = await deleteFriendTriggerReply(guildId, pattern, reply);
		if (!result.ok) {
			await interaction.reply({
				content: result.error,
				flags: EPHEMERAL,
				allowedMentions: MENTION_NONE,
			});
			return;
		}
		console.log(
			`friend-trigger delete-reply guild=${guildId} user=${interaction.user.id} pattern=${result.pattern} triggerRemoved=${result.triggerRemoved}`,
		);
		await interaction.reply({
			content: result.triggerRemoved
				? `Removed the last reply; deleted trigger \`${result.pattern}\`.`
				: `Removed one reply from \`${result.pattern}\`.`,
			flags: EPHEMERAL,
			allowedMentions: MENTION_NONE,
		});
	}
}
