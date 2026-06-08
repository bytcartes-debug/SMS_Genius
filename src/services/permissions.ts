import { PermissionsAndroid, Platform } from 'react-native';
import SmsModule from '../native/SmsModule';

export async function checkSmsPermissions(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return false;
  }

  try {
    const receiveSms = await PermissionsAndroid.check(
      PermissionsAndroid.PERMISSIONS.RECEIVE_SMS
    );
    const readSms = await PermissionsAndroid.check(
      PermissionsAndroid.PERMISSIONS.READ_SMS
    );
    const sendSms = await PermissionsAndroid.check(
      PermissionsAndroid.PERMISSIONS.SEND_SMS
    );
    
    let postNotifications = true;
    if (Number(Platform.Version) >= 33) {
      // POST_NOTIFICATIONS is required for Android 13+
      postNotifications = await PermissionsAndroid.check(
        'android.permission.POST_NOTIFICATIONS' as any
      );
    }

    return receiveSms && readSms && sendSms && postNotifications;
  } catch (err) {
    console.error('Error checking SMS permissions:', err);
    return false;
  }
}

export async function requestSmsPermissions(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return false;
  }
  
  try {
    return await SmsModule.requestSmsPermissions();
  } catch (err) {
    console.error('Error requesting SMS permissions via module:', err);
    return false;
  }
}
