import { prisma } from '../../core/prisma';
import { backupsService } from './backups.service';

/*
 * Для скриптів на сервері (ADR-0028), у контейнері застосунку:
 *   node dist/modules/backups/cli.js create daily|pre-deploy   — друкує ім'я копії
 *   node dist/modules/backups/cli.js mark-ok                   — «остання вдала копія» для Моніторингу
 */
async function main() {
  const [cmd, kind] = process.argv.slice(2);
  if (cmd === 'create' && (kind === 'daily' || kind === 'pre-deploy')) {
    const made = await backupsService.create(kind, null);
    console.log(made.name);
  } else if (cmd === 'mark-ok') {
    await backupsService.markDailyOk();
  } else {
    throw new Error('usage: cli.js create daily|pre-deploy | mark-ok');
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (err: unknown) => {
    console.error(err);
    await prisma.$disconnect();
    process.exit(1);
  });
