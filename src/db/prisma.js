import { PrismaClient } from '@prisma/client';

/** @type {PrismaClient | undefined} */
let client;

/**
 * Shared Prisma client (discord schema via DISCORD_DATABASE_URL).
 * @returns {PrismaClient}
 */
export function getPrisma() {
	if (!client) {
		client = new PrismaClient();
	}
	return client;
}
