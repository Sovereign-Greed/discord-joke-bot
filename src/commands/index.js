import * as help from './help.js';
import * as listTriggers from './listTriggers.js';
import * as listPatterns from './listPatterns.js';
import * as listReplies from './listReplies.js';
import * as friendTrigger from './friendTrigger.js';
import * as addQuote from './addQuote.js';
import * as cat from './cat.js';
import * as joke from './joke.js';
import * as roll from './roll.js';
import * as spell from './spell.js';
import * as monster from './monster.js';
import * as timer from './timer.js';
import * as checkDndAvailability from './checkDndAvailability.js';
import { EPHEMERAL } from '../constants/discordFlags.js';
import { MENTION_NONE } from '../constants/safeMentions.js';

/**
 * @typedef {{
 *   data: import('discord.js').SlashCommandBuilder,
 *   execute: (interaction: import('discord.js').ChatInputCommandInteraction) => Promise<void>,
 *   autocomplete?: (interaction: import('discord.js').AutocompleteInteraction) => Promise<void>,
 * }} SlashCommandModule
 */

/** @type {SlashCommandModule[]} */
const modules = [
	help,
	listTriggers,
	listPatterns,
	listReplies,
	friendTrigger,
	addQuote,
	cat,
	joke,
	roll,
	spell,
	monster,
	timer,
	checkDndAvailability,
];

const byName = new Map(modules.map((m) => [m.data.name, m]));

/**
 * JSON bodies for `REST.put(Routes.applicationCommands(...))`.
 */
export function getSlashCommandJson() {
	return modules.map((m) => m.data.toJSON());
}

/**
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 */
export async function handleChatInputCommand(interaction) {
	const command = byName.get(interaction.commandName);
	if (!command) {
		await interaction.reply({ content: 'Unknown command.', flags: EPHEMERAL, allowedMentions: MENTION_NONE });
		return;
	}
	await command.execute(interaction);
}

/**
 * @param {import('discord.js').AutocompleteInteraction} interaction
 */
export async function handleAutocomplete(interaction) {
	const command = byName.get(interaction.commandName);
	if (!command?.autocomplete) {
		await interaction.respond([]);
		return;
	}
	await command.autocomplete(interaction);
}
