import { Link } from 'react-router-dom';
import type { Task } from '@/shared/api/types';
import { t } from '@/shared/lib/texts';
import { Avatars, ControlSeal, Icon, Tag, TimeChip } from '@/shared/ui';
import { useFresh } from '../../lib/fresh';
import { timeChipFor } from '../../lib/timeTone';
import { shortName } from '@/shared/lib/names';
import { useSwipe } from './useSwipe';
import css from './TaskCard.module.css';

interface Props {
  task: Task;
  to: string;
  selected?: boolean;
  /** вузька колонка або обкладинка Flip: без виконавців і мітки пріоритету */
  compact?: boolean;
  onSwipeDone?: () => void;
  /** картка відкривається шаром над списком — прокрутка списку лишається на місці */
  keepScroll?: boolean;
}

/** Картка завдання в списку: суцільна біла, без розмиття (дешево для простих телефонів) */
export function TaskCard({ task, to, selected, compact, onSwipeDone, keepScroll }: Props) {
  const swipe = useSwipe(!!onSwipeDone && task.can.markDone, () => onSwipeDone?.());
  const chip = timeChipFor(task);
  const controller = task.control?.controller ? shortName(task.control.controller.name) : null;
  const tag = task.priority === 'URGENT' ? { tone: 'urgent' as const, text: t('tasks.priority.URGENT') } : task.overdue && !task.control ? { tone: 'late' as const, text: t('tasks.status.overdue') } : null;
  const closed = task.status === 'DONE' || task.status === 'CANCELLED';
  const fresh = useFresh(task.id);

  return (
    <div className={css.slot}>
      {swipe.dx > 0 && (
        <div className={css.under} aria-hidden="true">
          <Icon name="check" size={22} />
          {t('tasks.actions.done')}
        </div>
      )}
      <Link
        to={to}
        preventScrollReset={keepScroll}
        className={[css.card, selected && css.selected, closed && css.closed, compact && css.compact, fresh && css.fresh].filter(Boolean).join(' ')}
        style={swipe.dx ? { transform: `translateX(${swipe.dx}px)` } : undefined}
        aria-current={selected ? 'true' : undefined}
        {...swipe.handlers}
      >
        {(task.control || (tag && !compact)) && (
          <div className={css.top}>
            {task.control && <ControlSeal controller={compact ? null : controller} />}
            {tag && !compact && <Tag tone={tag.tone}>{tag.text}</Tag>}
          </div>
        )}
        <h3 className={css.title}>{task.title}</h3>
        <div className={css.bottom}>
          <TimeChip tone={chip.tone} time={chip.time} rest={chip.rest} />
          {!compact && <Avatars people={task.assignees} />}
        </div>
      </Link>
      {onSwipeDone && task.can.markDone && !closed && (
        <button type="button" className={css.doneBtn} aria-label={t('tasks.actions.done')} data-tip={t('tasks.actions.done')} onClick={onSwipeDone}>
          <Icon name="check" size={18} />
        </button>
      )}
    </div>
  );
}
