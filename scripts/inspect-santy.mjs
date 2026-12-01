import { config } from 'dotenv';
import { PrismaClient } from '@prisma/client';

config();
const prisma = new PrismaClient();

const rows = await prisma.discordChatTrigger.findMany({
	where: { pattern: { contains: 'santy', mode: 'insensitive' } },
	include: { replies: true },
});

for (const r of rows) {
	console.log(`id=${r.id} guild=${r.guildId} pattern=${r.pattern} mode=${r.matchMode} replies=${r.replies.length}`);
	for (const rep of r.replies) {
		console.log(`  - ${JSON.stringify(rep.replyText)}`);
	}
}

const all = await prisma.discordChatTrigger.findMany({
	where: { enabled: true },
	select: { pattern: true, guildId: true, _count: { select: { replies: true } } },
});
console.log('all patterns:', all.map((a) => `${a.pattern}@${a.guildId}(${a._count.replies})`).join(', '));

await prisma.$disconnect();
