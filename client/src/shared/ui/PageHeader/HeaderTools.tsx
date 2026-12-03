import { createContext, useContext, type ReactNode } from 'react';

const Ctx = createContext<ReactNode>(null);

/**
 * Інструменти оболонки в шапці кожної сторінки (Figma 92–99, «Шапка → Праворуч»): чип відмітки, далі — дзвіночок.
 * Оболонка дає їх один раз, а PageHeader ставить праворуч від заголовка — сторінкам нічого робити не треба.
 */
export function HeaderToolsProvider({ tools, children }: { tools: ReactNode; children: ReactNode }) {
  return <Ctx.Provider value={tools}>{children}</Ctx.Provider>;
}

export const useHeaderTools = () => useContext(Ctx);
