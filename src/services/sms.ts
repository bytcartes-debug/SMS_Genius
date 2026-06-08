import { DeviceEventEmitter, Platform } from 'react-native';
import SmsModule from '../native/SmsModule';
import { SmsPayload } from '../types';

export function subscribeToSms(callback: (payload: SmsPayload) => void) {
  if (Platform.OS !== 'android') {
    return { remove: () => {} };
  }

  // Activa la escucha en el lado nativo
  SmsModule.startListening();

  const subscription = DeviceEventEmitter.addListener(
    'onSmsReceived',
    (event: SmsPayload) => {
      callback(event);
    }
  );

  return {
    remove: () => {
      subscription.remove();
      SmsModule.stopListening();
    },
  };
}

export async function sendSms(to: string, body: string): Promise<void> {
  if (Platform.OS !== 'android') {
    throw new Error('SMS sending is only supported on Android.');
  }
  return SmsModule.sendSms(to, body);
}

export async function getQueuedMessages(): Promise<SmsPayload[]> {
  if (Platform.OS !== 'android') {
    return [];
  }
  return SmsModule.getQueuedMessages();
}
