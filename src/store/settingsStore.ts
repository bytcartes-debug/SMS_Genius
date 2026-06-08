import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import EncryptedStorage from 'react-native-encrypted-storage';
import { AppConfig, AIProvider } from '../types';

export const PROVIDER_PRESETS: Record<
  AIProvider,
  { name: string; baseUrl: string; defaultModel: string; suggestions: string[] }
> = {
  groq: {
    name: 'Groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'llama-3.3-70b-versatile',
    suggestions: [
      'llama-3.3-70b-versatile',
      'llama-3.1-8b-instant',
      'mixtral-8x7b-32768',
    ],
  },
  openai: {
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    suggestions: ['gpt-4o-mini', 'gpt-4o', 'gpt-3.5-turbo'],
  },
  openrouter: {
    name: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'google/gemini-2.5-flash',
    suggestions: [
      'google/gemini-2.5-flash',
      'meta-llama/llama-3.3-70b-instruct',
      'deepseek/deepseek-chat',
    ],
  },
  together: {
    name: 'Together AI',
    baseUrl: 'https://api.together.xyz/v1',
    defaultModel: 'meta-llama/Llama-3-70b-chat-hf',
    suggestions: [
      'meta-llama/Llama-3-70b-chat-hf',
      'mistralai/Mixtral-8x7B-Instruct-v0.1',
    ],
  },
  custom: {
    name: 'Custom',
    baseUrl: '',
    defaultModel: '',
    suggestions: [],
  },
};

interface SettingsState extends AppConfig {
  apiKey: string;
  isInitialized: boolean;
  setApiKey: (key: string) => Promise<void>;
  updateConfig: (config: Partial<AppConfig>) => void;
  loadSecureApiKey: () => Promise<void>;
  resetConfig: () => Promise<void>;
}

const DEFAULT_CONFIG: AppConfig = {
  provider: 'groq',
  baseUrl: PROVIDER_PRESETS.groq.baseUrl,
  model: PROVIDER_PRESETS.groq.defaultModel,
  systemPrompt:
    'Você é um assistente de IA conciso. Responda SMS recebidos de forma extremamente breve (máximo de 160 caracteres, preferencialmente menos).',
  prefix: 'Chat:',
  caseSensitive: false,
  temperature: 0.7,
  maxTokens: 200,
  historyLimit: 5,
  sendErrorFallback: true,
  errorFallbackMessage:
    'Desculpe, ocorreu um erro ao processar sua resposta de IA.',
  autoReplyEnabled: true,
};

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_CONFIG,
      apiKey: '',
      isInitialized: false,
      setApiKey: async (key: string) => {
        try {
          await EncryptedStorage.setItem('api_key', key);
          set({ apiKey: key });
        } catch (error) {
          console.error('Error saving API Key securely:', error);
        }
      },
      updateConfig: (config: Partial<AppConfig>) => {
        set((state) => {
          const newState = { ...state, ...config };
          // Si cambia el proveedor a un preestablecido y el usuario no especificó url/modelo, auto-rellenar
          if (config.provider && config.provider !== state.provider) {
            const preset = PROVIDER_PRESETS[config.provider];
            if (preset.baseUrl) {
              newState.baseUrl = preset.baseUrl;
              newState.model = preset.defaultModel;
            }
          }
          return newState;
        });
      },
      loadSecureApiKey: async () => {
        try {
          const key = await EncryptedStorage.getItem('api_key');
          set({ apiKey: key || '', isInitialized: true });
        } catch (error) {
          console.error('Error loading API Key securely:', error);
          set({ isInitialized: true });
        }
      },
      resetConfig: async () => {
        try {
          await EncryptedStorage.removeItem('api_key');
          set({ ...DEFAULT_CONFIG, apiKey: '', isInitialized: true });
        } catch (error) {
          console.error('Error resetting API settings:', error);
          set({ ...DEFAULT_CONFIG, apiKey: '', isInitialized: true });
        }
      },
    }),
    {
      name: 'sms-ai-settings',
      storage: createJSONStorage(() => AsyncStorage),
      // Evitar que la apiKey se guarde en AsyncStorage en texto plano
      partialize: (state) => {
        const rest = { ...state };
        delete (rest as any).apiKey;
        delete (rest as any).isInitialized;
        return rest;
      },
    }
  )
);
