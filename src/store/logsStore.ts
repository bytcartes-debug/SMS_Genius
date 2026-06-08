import { create } from 'zustand';
import { LogEntry } from '../types';

interface LogsState {
  logs: LogEntry[];
  addLog: (log: Omit<LogEntry, 'id' | 'timestamp'>) => void;
  clearLogs: () => void;
}

const MAX_LOGS = 500;

export const useLogsStore = create<LogsState>((set) => ({
  logs: [],
  addLog: (log) => {
    const newEntry: LogEntry = {
      ...log,
      id: Math.random().toString(36).substring(2, 11) + Date.now().toString(36),
      timestamp: Date.now(),
    };

    set((state) => {
      // Agregamos al inicio y recortamos si excede el máximo permitido
      const updatedLogs = [newEntry, ...state.logs];
      if (updatedLogs.length > MAX_LOGS) {
        updatedLogs.pop();
      }
      return { logs: updatedLogs };
    });
  },
  clearLogs: () => set({ logs: [] }),
}));
