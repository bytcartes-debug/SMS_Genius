import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SMSMessage, ChatTurn } from '../types';

interface MessagesState {
  messages: SMSMessage[];
  addMessage: (msg: Omit<SMSMessage, 'id'>) => string;
  updateMessage: (id: string, updates: Partial<SMSMessage>) => void;
  deleteMessage: (id: string) => void;
  deleteConversation: (from: string) => void;
  clearAll: () => void;
  getHistory: (from: string, limit: number) => ChatTurn[];
}

export const useMessagesStore = create<MessagesState>()(
  persist(
    (set, get) => ({
      messages: [],
      addMessage: (msg: Omit<SMSMessage, 'id'>) => {
        const id = Math.random().toString(36).substring(2, 11) + Date.now().toString(36);
        const newMsg: SMSMessage = {
          ...msg,
          id,
        };
        set((state) => ({
          messages: [...state.messages, newMsg],
        }));
        return id;
      },
      updateMessage: (id, updates) => {
        set((state) => ({
          messages: state.messages.map((m) =>
            m.id === id ? { ...m, ...updates } : m
          ),
        }));
      },
      deleteMessage: (id) => {
        set((state) => ({
          messages: state.messages.filter((m) => m.id !== id),
        }));
      },
      deleteConversation: (from) => {
        set((state) => ({
          messages: state.messages.filter((m) => m.from !== from),
        }));
      },
      clearAll: () => {
        set({ messages: [] });
      },
      getHistory: (from, limit) => {
        const { messages } = get();
        // Filtramos solo mensajes exitosos para el historial de contexto de la IA
        return messages
          .filter(
            (m) =>
              m.from === from &&
              (m.status === 'sent' || m.role === 'user')
          )
          .sort((a, b) => a.timestamp - b.timestamp)
          .slice(-limit)
          .map((m) => ({
            role: m.role,
            content: m.body,
          }));
      },
    }),
    {
      name: 'sms-ai-messages',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);

// Selector para computar estadísticas dinámicas
export const selectStats = (state: MessagesState) => {
  const todayStart = new Date().setHours(0, 0, 0, 0);
  const todayMessages = state.messages.filter((m) => m.timestamp >= todayStart);

  // Mensajes entrantes procesados hoy (rol user)
  const incomingToday = todayMessages.filter((m) => m.role === 'user');
  const totalProcessed = incomingToday.length;

  // Respuestas del asistente creadas hoy
  const repliesToday = todayMessages.filter((m) => m.role === 'assistant');
  const successfulReplies = repliesToday.filter((m) => m.status === 'sent');
  
  const successRate =
    totalProcessed > 0 ? (successfulReplies.length / totalProcessed) * 100 : 100;

  // Calcular tiempo de respuesta promedio (en segundos)
  // Para cada respuesta enviada por el asistente, buscamos el mensaje de usuario que la gatilló justo antes
  const sentReplies = state.messages.filter(
    (m) => m.role === 'assistant' && m.status === 'sent'
  );
  
  let totalDelayMs = 0;
  let count = 0;

  sentReplies.forEach((reply) => {
    const precedingUserMsg = state.messages
      .filter(
        (m) =>
          m.from === reply.from &&
          m.role === 'user' &&
          m.timestamp < reply.timestamp
      )
      .sort((a, b) => b.timestamp - a.timestamp)[0]; // el más cercano

    if (precedingUserMsg) {
      totalDelayMs += reply.timestamp - precedingUserMsg.timestamp;
      count++;
    }
  });

  const avgResponseTimeS = count > 0 ? totalDelayMs / count / 1000 : 0;

  return {
    totalProcessed,
    successRate: Math.min(100, Math.round(successRate)),
    avgResponseTime: Number(avgResponseTimeS.toFixed(1)),
  };
};
