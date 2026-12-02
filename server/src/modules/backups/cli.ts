import { prisma } from '../../core/prisma';
import { RESTORE_PRELUDE } from './backups.dump';
import { backupsRepository } from './backups.repository';
import { backupsService } from './backups.service';

/*
 * Для скриптів на сервері (ADR-0028), у контейнері застосунку:
 *   node dist/modules/backups/cli.js create daily|pre-deploy   — друкує ім'я копії
 *   node dist/modules/backups/cli.js mark-ok                   — «остання вдала копія» для Моніторингу
 *   node dist/modules/backups/cli.js restore-prelude           — SQL перед дампом для restore.sh: відкласти журнал, очистити схему
 *   node dist/modules/backups/cli.js merge-journal             — після міграцій: повернути журнал дій, зроблений після копії
 */
async function main() {
  const [cmd, kind] = process.argv.slice(2);
  if (cmd === 'create' && (kind === 'daily' || kind === 'pre-deploy')) {
    const made = await backupsService.create(kind, null);
    console.log(made.name);
  } else if (cmd === 'mark-ok') {
    await backupsService.markDailyOk();
  } else if (cmd === 'restore-prelude') {
    process.stdout.write(RESTORE_PRELUDE);
  } else if (cmd === 'merge-journal') {
    await backupsRepository.mergeJournal(null);
  } else {
    throw new Error('usage: cli.js create daily|pre-deploy | mark-ok | restore-prelude | merge-journal');
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (err: unknown) => {
    console.error(err);
    await prisma.$disconnect();
    process.exit(1);
  });
