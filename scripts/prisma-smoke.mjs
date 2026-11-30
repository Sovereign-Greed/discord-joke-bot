import { config } from 'dotenv';
import { PrismaClient, DiscordChatMatchMode } from '@prisma/client';

config();

const prisma = new PrismaClient();

try {
	await prisma.$connect();
	console.log('CONNECT: ok');

	const [triggers, replies, prefs, windows] = await Promise.all([
		prisma.discordChatTrigger.count(),
		prisma.discordChatTriggerReply.count(),
		prisma.discordUserPreferences.count(),
		prisma.discordAvailabilityWindow.count(),
	]);
	console.log('COUNTS:', JSON.stringify({ triggers, replies, prefs, windows }));

	const sample = await prisma.discordChatTrigger.findMany({
		take: 5,
		include: { replies: true },
		orderBy: { createdAt: 'desc' },
	});
	console.log('SAMPLE_TRIGGERS:', sample.length);
	for (const t of sample) {
		console.log(
			` - guild=${t.guildId} pattern=${JSON.stringify(t.pattern)} mode=${t.matchMode} replies=${t.replies.length} enabled=${t.enabled}`,
		);
	}

	const first = await prisma.discordChatTrigger.findFirst({ where: { enabled: true } });
	console.log('FIND_FIRST_ENABLED:', first ? 'hit' : 'none');
	console.log('ENUMS:', Object.keys(DiscordChatMatchMode).join(','));

	// Round-trip DML smoke: insert → read → delete (row delete only; no DROP)
	const probeGuild = '__prisma_smoke__';
	const created = await prisma.discordChatTrigger.create({
		data: {
			guildId: probeGuild,
			pattern: '__smoke_pattern__',
			matchMode: DiscordChatMatchMode.KEYWORD,
			caseSensitive: false,
			enabled: true,
			replies: {
				create: [{ replyText: 'smoke ok', weight: 1 }],
			},
		},
		include: { replies: true },
	});
	console.log('CREATE: ok', created.id, 'replies=', created.replies.length);

	const readBack = await prisma.discordChatTrigger.findUnique({
		where: { id: created.id },
		include: { replies: true },
	});
	if (!readBack || readBack.replies.length !== 1 || readBack.replies[0].replyText !== 'smoke ok') {
		throw new Error('read-back mismatch after create');
	}
	console.log('READ_BACK: ok');

	await prisma.discordChatTriggerReply.deleteMany({ where: { triggerId: created.id } });
	await prisma.discordChatTrigger.delete({ where: { id: created.id } });
	console.log('DELETE_ROWS: ok');

	const leftover = await prisma.discordChatTrigger.count({ where: { guildId: probeGuild } });
	if (leftover !== 0) {
		throw new Error(`probe rows left behind: ${leftover}`);
	}

	console.log('PRISMA_SMOKE: PASS');
}
catch (e) {
	console.error('PRISMA_SMOKE: FAIL');
	console.error(e);
	process.exitCode = 1;
}
finally {
	await prisma.$disconnect();
}
