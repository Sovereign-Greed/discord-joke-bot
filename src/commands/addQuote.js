import { ChannelType, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import {
	ADD_QUOTE_COOLDOWN_MS,
	FRIEND_TRIGGER_PATTERN_MAX,
	FRIEND_TRIGGER_REPLY_MAX,
} from '../constants/limits.js';
import { EPHEMERAL } from '../constants/discordFlags.js';
import { MENTION_NONE } from '../constants/safeMentions.js';
import { isAdminMember } from '../guards/admin.js';
import { capitalizePattern } from '../services/matchDbChatTrigger.js';
import { tryConsumeCooldown } from '../services/commandCooldown.js';
import {
	addReplyToExisting,
	listFriendTriggers,
} from '../services/friendTriggerStore.js';

export const data = new SlashCommandBuilder()
	.setName('add-quote')
	.setDescription('Admin: add a quote — see /list-patterns and /list-replies first')
	.setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
	.addStringOption((opt) =>
		opt
			.setName('pattern')
			.setDescription('Existing pattern from /list-patterns')
			.setRequired(true)
			.setMinLength(3)
			.setMaxLength(FRIEND_TRIGGER_PATTERN_MAX)
			.setAutocomplete(true),
	)
	.addStringOption((opt) =>
		opt
			.setName('quote')
			.setDescription('New reply line (check /list-replies to avoid duplicates)')
			.setRequired(true)
			.setMinLength(1)
			.setMaxLength(FRIEND_TRIGGER_REPLY_MAX),
	);

/**
 * Autocomplete existing guild patterns only — users cannot invent new patterns here.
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
				name: `${capitalizePattern(r.pattern)} (${r.replyCount} quotes)`.slice(0, 100),
				value: r.pattern.slice(0, FRIEND_TRIGGER_PATTERN_MAX),
			}));
		await interaction.respond(choices);
	}
	catch (err) {
		console.error('add-quote autocomplete failed:', err);
		await interaction.respond([]);
	}
}

/**
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 */
export async function execute(interaction) {
	if (!interaction.inGuild() || interaction.channel?.type === ChannelType.DM || !interaction.guildId) {
		await interaction.reply({
			content: '`/add-quote` only works inside a server.',
			flags: EPHEMERAL,
			allowedMentions: MENTION_NONE,
		});
		return;
	}

	if (!isAdminMember(interaction)) {
		await interaction.reply({
			content: 'Restricted: only admins can use `/add-quote`. Browse with `/list-patterns` and `/list-replies`.',
			flags: EPHEMERAL,
			allowedMentions: MENTION_NONE,
		});
		return;
	}

	const guildId = interaction.guildId;
	const cooldown = tryConsumeCooldown(
		`${guildId}:${interaction.user.id}:add-quote`,
		ADD_QUOTE_COOLDOWN_MS,
	);
	if (!cooldown.ok) {
		const secs = Math.ceil(cooldown.retryAfterMs / 1000);
		await interaction.reply({
			content: `Slow down — try again in **${secs}s**.`,
			flags: EPHEMERAL,
			allowedMentions: MENTION_NONE,
		});
		return;
	}

	await interaction.deferReply({ flags: EPHEMERAL });

	const pattern = interaction.options.getString('pattern', true);
	const quote = interaction.options.getString('quote', true);

	// Safeguard: only append to an existing pattern via the store API.
	// Never creates triggers, never deletes, never runs raw SQL.
	const result = await addReplyToExisting(guildId, pattern, quote, 1);
	if (!result.ok) {
		await interaction.editReply({
			content: result.error,
			allowedMentions: MENTION_NONE,
		});
		return;
	}

	console.log(
		`add-quote guild=${guildId} user=${interaction.user.id} pattern=${result.pattern} replies=${result.replyCount}`,
	);

	await interaction.editReply({
		content: [
			`Added a quote to **${capitalizePattern(result.pattern)}** (now ${result.replyCount} quotes).`,
			'Tip: browse names with `/list-patterns`, and see current lines with `/list-replies` before adding more.',
		].join('\n'),
		allowedMentions: MENTION_NONE,
	});
}
