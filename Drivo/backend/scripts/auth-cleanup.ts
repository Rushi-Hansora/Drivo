import { prisma } from '../src/config/prisma';

const DAY_MS = 24 * 60 * 60 * 1000;

export async function runAuthCleanup(now = new Date()) {
  const sevenDaysAgo = new Date(now.getTime() - 7 * DAY_MS);
  const ninetyDaysAgo = new Date(now.getTime() - 90 * DAY_MS);

  const [deletedSessions, deletedTokens, deletedEvents] = await prisma.$transaction([
    prisma.session.deleteMany({
      where: {
        expiresAt: { lt: sevenDaysAgo },
      },
    }),
    prisma.verificationToken.deleteMany({
      where: {
        OR: [{ usedAt: { lt: sevenDaysAgo } }, { expiresAt: { lt: sevenDaysAgo } }],
      },
    }),
    prisma.securityEvent.deleteMany({
      where: {
        createdAt: { lt: ninetyDaysAgo },
      },
    }),
  ]);

  return {
    deletedSessions: deletedSessions.count,
    deletedVerificationTokens: deletedTokens.count,
    deletedSecurityEvents: deletedEvents.count,
  };
}

if (require.main === module) {
  runAuthCleanup()
    .then((result) => {
      console.log('Auth cleanup completed:', result);
    })
    .catch((error: unknown) => {
      console.error('Auth cleanup failed:', error);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
