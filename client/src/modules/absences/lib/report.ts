/** Найдовший період довідки за раз — як на сервері: аркуш на кожен день (ADR-0026) */
export const MAX_REPORT_DAYS = 31;

/** «01.12.2026» з «2026-12-01» — як у паперовій формі */
export const dotted = (day: string) => day.split('-').reverse().join('.');

/** Скільки днів у періоді, обидва кінці включно */
export const spanDays = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 864e5) + 1;
