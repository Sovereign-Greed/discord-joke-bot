/**
 * Seed the classic friend-name triggers for one guild (multi-reply rotation).
 *
 * Usage:
 *   set FRIEND_TRIGGER_GUILD_ID=<discord guild snowflake>
 *   node scripts/seed-friend-triggers.mjs
 *
 * Requires DISCORD_DATABASE_URL in .env. Idempotent: skips duplicate replies.
 * Runtime picks a weighted-random reply when the pattern matches.
 */
import { config } from 'dotenv';
import { addFriendTriggerReply } from '../src/services/friendTriggerStore.js';

config();

/** @type {ReadonlyArray<{ pattern: string, replies: readonly string[] }>} */
const FRIENDS = [
	{
		pattern: 'raza',
		replies: [
			'synder cut is peak',
			'trust me, the Snyder Cut fixed everything',
			'peak cinema is when it\'s four hours long',
			'is a sword nonlethal?',
		],
	},
	{
		pattern: 'zack',
		replies: [
			'CHEEEEEEEEESE....and doughnuts',
			'I require cheese and doughnuts immediately',
			'the last jedi is peak',
		],
	},
	{
		pattern: 'nina',
		replies: [
			'I met obama at my HOA meeting',
			'the HOA minutes are wild this week',
			'presidential cameo at the community board, casual',
		],
	},
	{
		pattern: 'santy',
		replies: [
			'there is a cave that killed 200 people, lets go!',
			'dark hole in the ground? packed lunch ready',
			'Santy be like: if it has a body count, it\'s on the weekend itinerary',
		],
	},
	{
		pattern: 'kimo',
		replies: [
			'Quartertillias',
			'gaseous',
			'PINGUS',
		],
	},
	{
		pattern: 'danny',
		replies: [
			'Hey guys...breakfast is wack yo',
			'gooning is the tenet of edging',
		],
	},
	{
		pattern: 'mary',
		replies: [
			'OMG my heart is like so full rn',
			'emotional capacity: 110%',
			'my heart is doing overtime and I\'m thriving',
		],
	},
	{
		pattern: 'jade',
		replies: [
			'this furthers my agenda',
			'noted — agenda progress +1',
			'everything is going according to the agenda',
		],
	},
];

const guildId = process.env.FRIEND_TRIGGER_GUILD_ID?.trim();
if (!guildId || !/^\d{17,20}$/.test(guildId)) {
	console.error('Set FRIEND_TRIGGER_GUILD_ID to a Discord guild snowflake (17–20 digits).');
	process.exit(1);
}

if (!process.env.DISCORD_DATABASE_URL?.trim()) {
	console.error('Missing DISCORD_DATABASE_URL.');
	process.exit(1);
}

let created = 0;
let appended = 0;
let skipped = 0;

for (const row of FRIENDS) {
	for (const reply of row.replies) {
		const result = await addFriendTriggerReply(guildId, row.pattern, reply, 1);
		if (!result.ok) {
			if (/already exists/i.test(result.error)) {
				skipped += 1;
				console.log(`skip  ${row.pattern}: ${result.error}`);
				continue;
			}
			console.error(`fail  ${row.pattern}: ${result.error}`);
			process.exitCode = 1;
			continue;
		}
		if (result.createdTrigger) {
			created += 1;
			console.log(`create ${result.pattern} → "${reply.slice(0, 48)}${reply.length > 48 ? '…' : ''}"`);
		}
		else {
			appended += 1;
			console.log(`append ${result.pattern} (replies=${result.replyCount})`);
		}
	}
}

console.log(`Done. created=${created} appended=${appended} skipped=${skipped} guild=${guildId}`);
process.exit(process.exitCode ?? 0);
