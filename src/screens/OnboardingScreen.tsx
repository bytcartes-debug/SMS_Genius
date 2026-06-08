import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  useColorScheme,
  Linking,
  ScrollView,
  Alert,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import ReactNativeHapticFeedback from 'react-native-haptic-feedback';

import { RootStackParamList } from '../navigation/RootNavigator';
import { DarkThemeCustom, LightThemeCustom } from '../navigation/RootNavigator';
import { useSettingsStore, PROVIDER_PRESETS } from '../store/settingsStore';
import { requestSmsPermissions, checkSmsPermissions } from '../services/permissions';
import { AIProvider } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Onboarding'>;

const hapticOptions = {
  enableVibrateFallback: true,
  ignoreAndroidSystemSettings: false,
};

export default function OnboardingScreen({ navigation }: Props) {
  const isDarkMode = useColorScheme() === 'dark';
  const colors = isDarkMode ? DarkThemeCustom.colors : LightThemeCustom.colors;

  const [step, setStep] = useState(1);
  const [selectedProvider, setSelectedProvider] = useState<AIProvider>('groq');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [secureEntry, setSecureEntry] = useState(true);
  const [permissionError, setPermissionError] = useState(false);

  const setApiKey = useSettingsStore((state) => state.setApiKey);
  const updateConfig = useSettingsStore((state) => state.updateConfig);

  const triggerHaptic = (type: any = 'impactLight') => {
    try {
      ReactNativeHapticFeedback.trigger(type, hapticOptions);
    } catch {}
  };

  const handleNextStep = () => {
    triggerHaptic('impactLight');
    setStep((prev) => prev + 1);
  };

  const handlePrevStep = () => {
    triggerHaptic('impactLight');
    setStep((prev) => prev - 1);
  };

  const handleRequestPermissions = async () => {
    triggerHaptic('impactMedium');
    const granted = await requestSmsPermissions();
    if (granted) {
      setPermissionError(false);
      setStep(3);
    } else {
      setPermissionError(true);
      Alert.alert(
        'Permissões Negadas',
        'O aplicativo precisa das permissões de SMS para funcionar. Por favor, conceda-as nas configurações do sistema.',
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Abrir Configurações',
            onPress: () => {
              triggerHaptic('impactLight');
              Linking.openSettings();
            },
          },
        ]
      );
    }
  };

  const handleFinish = async () => {
    triggerHaptic('notificationSuccess');

    if (!apiKeyInput.trim()) {
      Alert.alert('Erro', 'Por favor, insira a chave da sua API.');
      return;
    }

    // Guardar configurações
    await setApiKey(apiKeyInput.trim());
    updateConfig({
      provider: selectedProvider,
      baseUrl: PROVIDER_PRESETS[selectedProvider].baseUrl,
      model: PROVIDER_PRESETS[selectedProvider].defaultModel,
    });

    // Validar se as permissões realmente foram concedidas de última hora
    const hasPerms = await checkSmsPermissions();
    if (hasPerms) {
      navigation.replace('Main');
    } else {
      setStep(2);
      setPermissionError(true);
      Alert.alert('Erro', 'As permissões de SMS ainda não foram ativadas.');
    }
  };

  const providersList: { id: AIProvider; label: string; icon: string }[] = [
    { id: 'groq', label: 'Groq', icon: 'lightning-bolt' },
    { id: 'openai', label: 'OpenAI', icon: 'brain' },
    { id: 'openrouter', label: 'OpenRouter', icon: 'routes' },
    { id: 'together', label: 'Together AI', icon: 'account-group' },
    { id: 'custom', label: 'Custom URL', icon: 'server-network' },
  ];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Indicador de progresso */}
      <View style={styles.progressContainer}>
        {[1, 2, 3].map((s) => (
          <View
            key={s}
            style={[
              styles.progressBar,
              {
                backgroundColor:
                  s <= step
                    ? colors.primary
                    : isDarkMode
                    ? '#334155'
                    : '#e2e8f0',
              },
            ]}
          />
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {step === 1 && (
          <View style={styles.stepContent}>
            <View style={[styles.iconWrapper, { backgroundColor: isDarkMode ? '#1e1b4b' : '#e0e7ff' }]}>
              <MaterialCommunityIcons name="robot" size={60} color={colors.primary} />
            </View>
            <Text style={[styles.title, { color: colors.text }]}>SMS AI Auto-Reply</Text>
            <Text style={styles.description}>
              Automatize respostas para suas mensagens de texto de forma instantânea usando Inteligência Artificial de última geração.
            </Text>
            
            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <MaterialCommunityIcons name="shield-check" size={24} color="#10b981" />
              <View style={styles.cardTextWrapper}>
                <Text style={[styles.cardTitle, { color: colors.text }]}>Privacidade Garantida</Text>
                <Text style={styles.cardText}>
                  Toda a automação roda localmente no seu dispositivo. Suas chaves de API e mensagens nunca são enviadas para nós ou terceiros, exceto para o seu provedor de IA escolhido.
                </Text>
              </View>
            </View>

            <TouchableOpacity style={[styles.button, { backgroundColor: colors.primary }]} onPress={handleNextStep}>
              <Text style={styles.buttonText}>Começar</Text>
              <MaterialCommunityIcons name="arrow-right" size={20} color="#fff" />
            </TouchableOpacity>
          </View>
        )}

        {step === 2 && (
          <View style={styles.stepContent}>
            <View style={[styles.iconWrapper, { backgroundColor: permissionError ? '#451a1a' : (isDarkMode ? '#1e1b4b' : '#e0e7ff') }]}>
              <MaterialCommunityIcons
                name={permissionError ? 'alert-circle' : 'message-lock'}
                size={60}
                color={permissionError ? '#ef4444' : colors.primary}
              />
            </View>
            <Text style={[styles.title, { color: colors.text }]}>Permissões Necessárias</Text>
            <Text style={styles.description}>
              O Android exige permissões explícitas para ler mensagens SMS recebidas e para enviar respostas automáticas via SMS de volta.
            </Text>

            <View style={styles.bulletList}>
              <View style={styles.bulletItem}>
                <MaterialCommunityIcons name="check-circle-outline" size={18} color={colors.primary} />
                <Text style={[styles.bulletText, { color: colors.text }]}>RECEIVE_SMS: Detectar novos SMS de gatilho.</Text>
              </View>
              <View style={styles.bulletItem}>
                <MaterialCommunityIcons name="check-circle-outline" size={18} color={colors.primary} />
                <Text style={[styles.bulletText, { color: colors.text }]}>SEND_SMS: Enviar as respostas da IA.</Text>
              </View>
              <View style={styles.bulletItem}>
                <MaterialCommunityIcons name="check-circle-outline" size={18} color={colors.primary} />
                <Text style={[styles.bulletText, { color: colors.text }]}>POST_NOTIFICATIONS: Manter o serviço ativo.</Text>
              </View>
            </View>

            <TouchableOpacity style={[styles.button, { backgroundColor: colors.primary }]} onPress={handleRequestPermissions}>
              <Text style={styles.buttonText}>Conceder Permissões</Text>
              <MaterialCommunityIcons name="shield-lock-open" size={20} color="#fff" />
            </TouchableOpacity>

            <TouchableOpacity style={styles.backButton} onPress={handlePrevStep}>
              <Text style={[styles.backButtonText, { color: colors.text }]}>Voltar</Text>
            </TouchableOpacity>
          </View>
        )}

        {step === 3 && (
          <View style={styles.stepContent}>
            <Text style={[styles.title, { color: colors.text, fontSize: 22 }]}>Configuração da IA</Text>
            <Text style={styles.description}>
              Selecione seu provedor de IA e cole sua chave de acesso. Você poderá alterar todos os parâmetros de URL e modelo depois.
            </Text>

            {/* Seleção do Provider */}
            <Text style={[styles.sectionLabel, { color: colors.text }]}>Provedor de API</Text>
            <View style={styles.providerGrid}>
              {providersList.map((prov) => {
                const isSelected = selectedProvider === prov.id;
                return (
                  <TouchableOpacity
                    key={prov.id}
                    style={[
                      styles.providerCard,
                      {
                        backgroundColor: isSelected
                          ? colors.primary
                          : colors.card,
                        borderColor: isSelected ? colors.primary : colors.border,
                      },
                    ]}
                    onPress={() => {
                      triggerHaptic('impactLight');
                      setSelectedProvider(prov.id);
                    }}
                  >
                    <MaterialCommunityIcons
                      name={prov.icon}
                      size={24}
                      color={isSelected ? '#fff' : colors.text}
                    />
                    <Text
                      style={[
                        styles.providerCardLabel,
                        { color: isSelected ? '#fff' : colors.text },
                      ]}
                    >
                      {prov.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Input de API Key */}
            <Text style={[styles.sectionLabel, { color: colors.text, marginTop: 16 }]}>
              Chave da API (API Key)
            </Text>
            <View
              style={[
                styles.inputContainer,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                },
              ]}
            >
              <TextInput
                style={[styles.input, { color: colors.text }]}
                placeholder={`Cole sua API key do ${PROVIDER_PRESETS[selectedProvider].name}`}
                placeholderTextColor={isDarkMode ? '#64748b' : '#94a3b8'}
                value={apiKeyInput}
                onChangeText={setApiKeyInput}
                secureTextEntry={secureEntry}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <TouchableOpacity
                onPress={() => {
                  triggerHaptic('impactLight');
                  setSecureEntry(!secureEntry);
                }}
                style={styles.eyeIcon}
              >
                <MaterialCommunityIcons
                  name={secureEntry ? 'eye-off' : 'eye'}
                  size={20}
                  color={isDarkMode ? '#64748b' : '#94a3b8'}
                />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[styles.button, { backgroundColor: colors.primary, marginTop: 24 }]}
              onPress={handleFinish}
            >
              <Text style={styles.buttonText}>Concluir Configuração</Text>
              <MaterialCommunityIcons name="check-bold" size={20} color="#fff" />
            </TouchableOpacity>

            <TouchableOpacity style={styles.backButton} onPress={handlePrevStep}>
              <Text style={[styles.backButtonText, { color: colors.text }]}>Voltar</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  progressContainer: {
    flexDirection: 'row',
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 20,
    justifyContent: 'space-between',
  },
  progressBar: {
    height: 4,
    flex: 1,
    marginHorizontal: 4,
    borderRadius: 2,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingBottom: 40,
  },
  stepContent: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    paddingTop: 10,
  },
  iconWrapper: {
    width: 110,
    height: 110,
    borderRadius: 55,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  title: {
    fontSize: 26,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 12,
  },
  description: {
    fontSize: 15,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 28,
    paddingHorizontal: 10,
  },
  card: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    marginBottom: 32,
    width: '100%',
    alignItems: 'flex-start',
  },
  cardTextWrapper: {
    flex: 1,
    marginLeft: 12,
  },
  cardTitle: {
    fontWeight: 'bold',
    fontSize: 15,
    marginBottom: 4,
  },
  cardText: {
    fontSize: 13,
    color: '#64748b',
    lineHeight: 18,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 52,
    borderRadius: 14,
    paddingHorizontal: 24,
    width: '100%',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  buttonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
    marginRight: 8,
  },
  backButton: {
    marginTop: 16,
    paddingVertical: 10,
  },
  backButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  bulletList: {
    width: '100%',
    marginBottom: 32,
    paddingHorizontal: 8,
  },
  bulletItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 6,
  },
  bulletText: {
    fontSize: 14,
    marginLeft: 10,
    fontWeight: '500',
  },
  sectionLabel: {
    alignSelf: 'flex-start',
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  providerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    width: '100%',
  },
  providerCard: {
    width: '48%',
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  providerCardLabel: {
    marginTop: 6,
    fontSize: 13,
    fontWeight: '600',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    width: '100%',
    height: 52,
    paddingHorizontal: 12,
  },
  input: {
    flex: 1,
    fontSize: 14,
    height: '100%',
  },
  eyeIcon: {
    padding: 8,
  },
});
