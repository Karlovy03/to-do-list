import { dayOf, dayTitle, noonOf } from '../../lib/days';
import { DateTimePicker } from './DateTimePicker';

const partsOf = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return { y, m, d };
};

interface Props {
  /** день «РРРР-ММ-ДД» за Києвом */
  value: string;
  onChange: (day: string) => void;
  label: string;
  /** найраніший день; типово — сьогодні */
  min?: string;
  /** як показати обраний день; типово — «Сьогодні, 1 грудня» */
  format?: (day: string) => string;
}

/** Вибір дня без часу — той самий власний календар, що й для терміну (без системних вікон браузера) */
export function DatePicker({ value, onChange, label, min, format = dayTitle }: Props) {
  return (
    <DateTimePicker
      label={label}
      value={noonOf(value)}
      onChange={(d) => onChange(dayOf(d))}
      withTime={false}
      minDay={min ? partsOf(min) : undefined}
      format={(d) => format(dayOf(d))}
      icon="calendar"
    />
  );
}
