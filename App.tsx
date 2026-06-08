import React, { useEffect, useState } from 'react';
import {
  StatusBar,
  useColorScheme,
  ActivityIndicator,
  View,
  Text,
  StyleSheet,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import RootNavigator, {
  DarkThemeCustom,
  LightThemeCustom,
} from './src/navigation/RootNavigator';
import { useSettingsStore } from './src/store/settingsStore';
import { checkSmsPermissions } from './src/services/permissions';
import { useSmsAutoReply } from './src/hooks/useSmsAutoReply';

function AppContent() {
  const isDarkMode = useColorScheme() === 'dark';
  const colors = isDarkMode ? DarkThemeCustom.colors : LightThemeCustom.colors;

  const loadSecureApiKey = useSettingsStore((state) => state.loadSecureApiKey);
  const isSettingsInitialized = useSettingsStore((state) => state.isInitialized);

  const [initialRoute, setInitialRoute] = useState<'Onboarding' | 'Main' | null>(
    null
  );

  // Iniciar a escuta do SMS em background
  useSmsAutoReply();

  useEffect(() => {
    const initApp = async () => {
      // 1. Carregar chave criptografada de forma segura
      await loadSecureApiKey();

      // 2. Verificar se o usuário já concedeu permissões
      const hasPerms = await checkSmsPermissions();
      setInitialRoute(hasPerms ? 'Main' : 'Onboarding');
    };

    initApp();
  }, [loadSecureApiKey]);

  if (!isSettingsInitialized || initialRoute === null) {
    return (
      <View style={[styles.splash, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.splashText, { color: colors.text }]}>
          SMS AI Auto-Reply
        </Text>
        <Text style={styles.splashSubtext}>
          Inicializando serviço de automação...
        </Text>
      </View>
    );
  }

  return (
    <NavigationContainer theme={isDarkMode ? DarkThemeCustom : LightThemeCustom}>
      <StatusBar
        barStyle={isDarkMode ? 'light-content' : 'dark-content'}
        backgroundColor={colors.card}
      />
      <RootNavigator initialRoute={initialRoute} />
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppContent />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  splashText: {
    marginTop: 20,
    fontSize: 22,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  splashSubtext: {
    marginTop: 8,
    fontSize: 14,
    color: '#64748b',
  },
});
