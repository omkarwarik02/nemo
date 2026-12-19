import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

/**
 * The login token, kept in the OS keystore (Android Keystore / iOS Keychain)
 * via expo-secure-store: encrypted at rest, never in plain AsyncStorage.
 * The web build (a development preview only) has no keystore, so it uses
 * sessionStorage, which is cleared when the tab closes.
 */
const TOKEN_KEY = 'nemo.authToken';
const options: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
const web = Platform.OS === 'web';

export const session = {
  async getToken(): Promise<string | null> {
    try {
      return web ? globalThis.sessionStorage?.getItem(TOKEN_KEY) ?? null : await SecureStore.getItemAsync(TOKEN_KEY, options);
    } catch {
      return null;
    }
  },
  async setToken(token: string): Promise<void> {
    if (web) globalThis.sessionStorage?.setItem(TOKEN_KEY, token);
    else await SecureStore.setItemAsync(TOKEN_KEY, token, options);
  },
  async clear(): Promise<void> {
    try {
      if (web) globalThis.sessionStorage?.removeItem(TOKEN_KEY);
      else await SecureStore.deleteItemAsync(TOKEN_KEY, options);
    } catch {
      // Nothing stored: already signed out.
    }
  },
};
