export type AIProvider = 'groq' | 'openai' | 'openrouter' | 'together' | 'custom';

export interface AIConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
  systemPrompt: string;
  temperature: number;
  maxTokens: number;
}

export interface AppConfig {
  provider: AIProvider;
  baseUrl: string;
  model: string;
  systemPrompt: string;
  prefix: string;
  caseSensitive: boolean;
  temperature: number;
  maxTokens: number;
  historyLimit: number;
  sendErrorFallback: boolean;
  errorFallbackMessage: string;
  autoReplyEnabled: boolean;
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface SMSMessage {
  id: string;
  from: string;
  body: string;
  timestamp: number;
  role: 'user' | 'assistant';
  status: 'pending' | 'processing' | 'sent' | 'error';
  modelUsed?: string;
}

export interface LogEntry {
  id: string;
  timestamp: number;
  level: 'info' | 'warn' | 'error';
  type: 'sms_in' | 'sms_out' | 'ai_call' | 'permission';
  message: string;
  details?: string;
}

export interface SmsPayload {
  from: string;
  body: string;
  timestamp: number;
}
