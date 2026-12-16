/**
 * Push notifications through Firebase Cloud Messaging.
 *
 * - Android: the native device token from expo-notifications is an FCM token the backend sends to.
 * - iOS: the native token is an APNs token, which FCM HTTP v1 cannot address, so iOS registration is
 *   skipped until @react-native-firebase/messaging and an APNs key are added (in-app + email still work).
 * - Expo Go cannot receive remote push; use an EAS development build with google-services.json.
 */
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { notificationsApi } from './notifications';

type Audience = 'customer' | 'professional';
const tokenKey = (audience: Audience) => `meraki.push.token.${audience}.v1`;

let handlerInstalled = false;
/** Show pushes as banners while the app is open. Call once at startup. */
export function installNotificationHandler() {
  if (handlerInstalled || Platform.OS === 'web') return;
  handlerInstalled = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

export function pushSupported() {
  return (
    Platform.OS === 'android' && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient // Expo Go
  );
}

/** Asks permission (once), registers this device's FCM token for the signed-in account. Never throws. */
export async function registerForPush(audience: Audience): Promise<boolean> {
  if (!pushSupported()) return false;
  try {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Meraki Services',
      importance: Notifications.AndroidImportance.HIGH,
    });
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return false;
    const { data: token } = await Notifications.getDevicePushTokenAsync();
    if (typeof token !== 'string' || !token) return false;
    await notificationsApi.registerDevice(audience, token, 'android');
    await SecureStore.setItemAsync(tokenKey(audience), token);
    return true;
  } catch (error) {
    if (__DEV__) console.warn('[Meraki push] registration failed:', (error as Error)?.message);
    return false;
  }
}

/** Stops pushes to this device for the account that is signing out. Call before clearing its token. */
export async function unregisterFromPush(audience: Audience): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const token = await SecureStore.getItemAsync(tokenKey(audience));
    if (!token) return;
    await notificationsApi.unregisterDevice(audience, token).catch(() => undefined);
    await SecureStore.deleteItemAsync(tokenKey(audience));
  } catch {
    // Signing out must never fail because of push cleanup.
  }
}
