/**
 * Seed the classic friend-name triggers for one guild.
 *
 * Usage:
 *   set FRIEND_TRIGGER_GUILD_ID=<discord guild snowflake>
 *   node scripts/seed-friend-triggers.mjs
 *
 * Requires DISCORD_DATABASE_URL in .env. Idempotent: skips duplicate replies.
 */
import { config } from 'dotenv';
import { addFriendTriggerReply } from '../src/services/friendTriggerStore.js';

config();

const FRIENDS = [
	{ pattern: 'raza', reply: 'Raza be like: synder cut is peak' },
	{ pattern: 'zack', reply: 'Zack be like: CHEEEEEEEEESE....and doughnuts' },
	{ pattern: 'nina', reply: 'Nina be like: I met obama at my HOA meeting' },
	{ pattern: 'santy', reply: 'Santy be like: there is a cave that killed 200 people, lets go!' },
	{ pattern: 'kimo', reply: 'Kimo be like: Quartertillias XD' },
	{ pattern: 'danny', reply: 'Danny be like: Hey guys...breakfast is wack yo' },
	{ pattern: 'mary', reply: 'Mary be like: OMG my heart is like so full rn' },
	{ pattern: 'jade', reply: 'Jade be like: This furthers my agenda' },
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
	const result = await addFriendTriggerReply(guildId, row.pattern, row.reply, 1);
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
		console.log(`create ${result.pattern}`);
	}
	else {
		appended += 1;
		console.log(`append ${result.pattern} (replies=${result.replyCount})`);
	}
}

console.log(`Done. created=${created} appended=${appended} skipped=${skipped} guild=${guildId}`);
process.exit(process.exitCode ?? 0);
