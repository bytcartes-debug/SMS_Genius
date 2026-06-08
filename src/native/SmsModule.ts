import { NativeModules } from 'react-native';
import { SmsPayload } from '../types';

interface SmsModuleType {
  startListening(): void;
  stopListening(): void;
  getQueuedMessages(): Promise<SmsPayload[]>;
  sendSms(to: string, body: string): Promise<void>;
  requestSmsPermissions(): Promise<boolean>;
  copyToClipboard(text: string): void;
}

const { SmsModule } = NativeModules;

const MockSmsModule: SmsModuleType = {
  startListening: () => {
    console.warn('SMS automation is Android-only (startListening ignored)');
  },
  stopListening: () => {
    console.warn('SMS automation is Android-only (stopListening ignored)');
  },
  getQueuedMessages: () => {
    return Promise.resolve([]);
  },
  sendSms: () => {
    return Promise.reject(new Error('SMS automation is Android-only'));
  },
  requestSmsPermissions: () => {
    return Promise.resolve(false);
  },
  copyToClipboard: (text: string) => {
    console.warn('Clipboard copy simulated:', text);
  },
};

const SmsModuleExport = SmsModule ? SmsModule : MockSmsModule;

export default SmsModuleExport as SmsModuleType;
