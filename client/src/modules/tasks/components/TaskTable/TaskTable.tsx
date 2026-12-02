import type { Task } from '@/shared/api/types';
import { shortName } from '@/shared/lib/names';
import { t } from '@/shared/lib/texts';
import { Avatars, ControlSeal, GroupHeader, ListRow, ListTable, RowLink, Tag, TimeChip, type TableColumn } from '@/shared/ui';
import { groupTasks } from '../../lib/grouping';
import { timeChipFor } from '../../lib/timeTone';
import { groupAnchor } from '../TaskList/TaskList';
import css from './TaskTable.module.css';

const TONE = { late: 'late', today: 'today', upcoming: 'upcoming', done: 'done' } as const;

const columns = (): TableColumn[] => [
  { label: t('tasks.table.task') },
  { label: t('tasks.table.deadline'), width: '16rem', wide: true },
  { label: t('tasks.table.assignees'), width: '6.5rem', wide: true },
  { label: t('tasks.table.control'), width: '14.5rem', wide: true },
  { label: t('tasks.table.mark'), width: '8.5rem', wide: true },
];

interface Props {
  tasks: Task[];
  base: string;
  selectedId?: string;
  hidden?: Set<string>;
  /** картка відкривається шаром — прокрутка списку лишається */
  keepScroll?: boolean;
}

/** Ті самі групи, що й у картках, але щільно: одне завдання — один рядок (Figma 93, порції по 50) */
export function TaskTable({ tasks, base, selectedId, hidden, keepScroll }: Props) {
  const cols = columns();
  return (
    <div className={css.list}>
      {groupTasks(tasks.filter((x) => !hidden?.has(x.id))).map((g) => (
        <section key={g.id} id={groupAnchor(g.id)} className={css.group} aria-label={t(`tasks.groups.${g.id}`)}>
          <GroupHeader tone={TONE[g.id]} title={t(`tasks.groups.${g.id}`)} count={g.tasks.length} />
          <ListTable label={t(`tasks.groups.${g.id}`)} columns={cols}>
            {g.tasks.map((task) => (
              <TaskRow key={task.id} task={task} to={`${base}/t/${task.id}`} selected={task.id === selectedId} keepScroll={keepScroll} />
            ))}
          </ListTable>
        </section>
      ))}
    </div>
  );
}

function TaskRow({ task, to, selected, keepScroll }: { task: Task; to: string; selected: boolean; keepScroll?: boolean }) {
  const chip = timeChipFor(task);
  const controller = task.control?.controller ? shortName(task.control.controller.name) : null;
  const tag = task.priority === 'URGENT' ? { tone: 'urgent' as const, text: t('tasks.priority.URGENT') } : task.overdue ? { tone: 'late' as const, text: t('tasks.status.overdue') } : null;
  return (
    <ListRow selected={selected} muted={task.status === 'DONE' || task.status === 'CANCELLED'}>
      <td>
        <RowLink to={to} selected={selected} keepScroll={keepScroll}>
          {task.title}
        </RowLink>
        <div data-phone>
          <TimeChip tone={chip.tone} time={chip.time} rest={chip.rest} />
        </div>
      </td>
      <td data-wide>
        <TimeChip tone={chip.tone} time={chip.time} rest={chip.rest} />
      </td>
      <td data-wide>
        <Avatars people={task.assignees} />
      </td>
      <td data-wide>{task.control ? <ControlSeal controller={controller} /> : <span className={css.none}>{t('tasks.table.no_control')}</span>}</td>
      <td data-wide>{tag && <Tag tone={tag.tone}>{tag.text}</Tag>}</td>
    </ListRow>
  );
}
