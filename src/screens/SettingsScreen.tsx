import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  useColorScheme,
  Alert,
  ActivityIndicator,
  Share,
} from 'react-native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import ReactNativeHapticFeedback from 'react-native-haptic-feedback';

import { DarkThemeCustom, LightThemeCustom } from '../navigation/RootNavigator';
import { useSettingsStore, PROVIDER_PRESETS } from '../store/settingsStore';
import { useMessagesStore } from '../store/messagesStore';
import { useLogsStore } from '../store/logsStore';
import { AIProvider } from '../types';

const hapticOptions = {
  enableVibrateFallback: true,
  ignoreAndroidSystemSettings: false,
};

export default function SettingsScreen() {
  const isDarkMode = useColorScheme() === 'dark';
  const colors = isDarkMode ? DarkThemeCustom.colors : LightThemeCustom.colors;

  const triggerHaptic = (type: any = 'impactLight') => {
    try {
      ReactNativeHapticFeedback.trigger(type, hapticOptions);
    } catch {}
  };

  // Carregar dados globais da Store
  const settings = useSettingsStore();
  const clearMessages = useMessagesStore((state) => state.clearAll);
  const { logs, clearLogs } = useLogsStore();

  // Estados locais para formulário
  const [provider, setProvider] = useState<AIProvider>(settings.provider);
  const [baseUrl, setBaseUrl] = useState(settings.baseUrl);
  const [model, setModel] = useState(settings.model);
  const [apiKey, setApiKey] = useState(settings.apiKey);
  const [systemPrompt, setSystemPrompt] = useState(settings.systemPrompt);
  const [prefix, setPrefix] = useState(settings.prefix);
  const [caseSensitive, setCaseSensitive] = useState(settings.caseSensitive);
  const [temperature, setTemperature] = useState(settings.temperature);
  const [maxTokens, setMaxTokens] = useState(settings.maxTokens);
  const [historyLimit, setHistoryLimit] = useState(settings.historyLimit);
  const [sendErrorFallback, setSendErrorFallback] = useState(settings.sendErrorFallback);
  const [errorFallbackMessage, setErrorFallbackMessage] = useState(settings.errorFallbackMessage);

  // Controle de UI
  const [secureEntry, setSecureEntry] = useState(true);
  const [isTesting, setIsTesting] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    provider: true,
    auth: false,
    prompt: false,
    trigger: false,
    params: false,
    sms: false,
    danger: false,
  });

  // Atualizar inputs locais se a store inicializar tardiamente
  useEffect(() => {
    setApiKey(settings.apiKey);
  }, [settings.apiKey]);

  const toggleSection = (section: string) => {
    triggerHaptic('impactLight');
    setExpanded((prev) => ({ ...prev, [section]: !prev[section] }));
  };

  const handleProviderChange = (item: AIProvider) => {
    triggerHaptic('impactLight');
    setProvider(item);
    const preset = PROVIDER_PRESETS[item];
    if (preset.baseUrl) {
      setBaseUrl(preset.baseUrl);
      setModel(preset.defaultModel);
    } else {
      setBaseUrl('');
      setModel('');
    }
  };

  const handleTestConnection = async () => {
    if (!apiKey.trim()) {
      Alert.alert('Erro', 'Insira uma API Key antes de testar.');
      return;
    }

    setIsTesting(true);
    triggerHaptic('impactMedium');

    try {
      const cleanUrl = baseUrl.replace(/\/+$/, '');
      const url = `${cleanUrl}/models`;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s timeout

      const response = await fetch(url, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${apiKey.trim()}`,
        },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (response.ok || response.status === 200) {
        triggerHaptic('notificationSuccess');
        Alert.alert('Sucesso', 'Conexão estabelecida! Chave de API ativa e URL correta.');
      } else {
        triggerHaptic('notificationError');
        Alert.alert(
          'Falha',
          `Erro HTTP ${response.status}. Verifique suas credenciais.`
        );
      }
    } catch (err: any) {
      triggerHaptic('notificationError');
      Alert.alert('Erro de Rede', `Incapaz de conectar à API:\n${err.message}`);
    } finally {
      setIsTesting(false);
    }
  };

  const handleSave = async () => {
    if (!baseUrl.trim()) {
      Alert.alert('Erro', 'O campo URL Base é obrigatório.');
      return;
    }
    if (!model.trim()) {
      Alert.alert('Erro', 'O campo Modelo é obrigatório.');
      return;
    }
    if (!prefix.trim()) {
      Alert.alert('Erro', 'O prefixo do gatilho não pode estar vazio.');
      return;
    }

    triggerHaptic('notificationSuccess');

    // Salvar API Key de forma segura
    await settings.setApiKey(apiKey);

    // Salvar configurações normais
    settings.updateConfig({
      provider,
      baseUrl: baseUrl.trim(),
      model: model.trim(),
      systemPrompt: systemPrompt.trim(),
      prefix: prefix.trim(),
      caseSensitive,
      temperature,
      maxTokens,
      historyLimit,
      sendErrorFallback,
      errorFallbackMessage: errorFallbackMessage.trim(),
    });

    Alert.alert('Salvo', 'Configurações atualizadas com sucesso!');
  };

  const handleReset = () => {
    triggerHaptic('impactHeavy');
    Alert.alert(
      'Resetar Configurações',
      'Tem certeza de que deseja resetar todas as configurações do app para os valores padrão?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Resetar',
          style: 'destructive',
          onPress: async () => {
            await settings.resetConfig();
            setProvider('groq');
            setBaseUrl(PROVIDER_PRESETS.groq.baseUrl);
            setModel(PROVIDER_PRESETS.groq.defaultModel);
            setApiKey('');
            setSystemPrompt('Você é um assistente de IA conciso...');
            setPrefix('Chat:');
            setCaseSensitive(false);
            setTemperature(0.7);
            setMaxTokens(200);
            setHistoryLimit(5);
            setSendErrorFallback(true);
            setErrorFallbackMessage('Desculpe, erro ao processar...');
            Alert.alert('Resetado', 'Configurações resetadas!');
          },
        },
      ]
    );
  };

  const handleExportLogs = async () => {
    triggerHaptic('impactLight');
    if (logs.length === 0) {
      Alert.alert('Logs Vazios', 'Não há logs de auditoria gravados ainda.');
      return;
    }

    try {
      const logsJson = JSON.stringify(logs, null, 2);
      await Share.share({
        title: 'SMS AI Logs',
        message: logsJson,
      });
    } catch (e: any) {
      Alert.alert('Erro ao Compartilhar', e.message);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Provedor e Modelo */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <TouchableOpacity
            style={styles.cardHeader}
            onPress={() => toggleSection('provider')}
          >
            <View style={styles.headerLeft}>
              <MaterialCommunityIcons name="earth" size={22} color={colors.primary} />
              <Text style={[styles.cardTitle, { color: colors.text }]}>IA Provider & Modelo</Text>
            </View>
            <MaterialCommunityIcons
              name={expanded.provider ? 'chevron-up' : 'chevron-down'}
              size={20}
              color={colors.text}
            />
          </TouchableOpacity>

          {expanded.provider && (
            <View style={styles.cardBody}>
              <Text style={[styles.label, { color: colors.text }]}>Escolha o Provedor</Text>
              <View style={styles.providerOptions}>
                {(['groq', 'openai', 'openrouter', 'custom'] as AIProvider[]).map((p) => {
                  const isSel = provider === p;
                  return (
                    <TouchableOpacity
                      key={p}
                      style={[
                        styles.providerBtn,
                        {
                          backgroundColor: isSel ? colors.primary : 'transparent',
                          borderColor: isSel ? colors.primary : colors.border,
                        },
                      ]}
                      onPress={() => handleProviderChange(p)}
                    >
                      <Text
                        style={[
                          styles.providerBtnText,
                          {
                            color: isSel ? '#fff' : colors.text,
                            fontWeight: isSel ? 'bold' : 'normal',
                          },
                        ]}
                      >
                        {p.toUpperCase()}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.label, { color: colors.text, marginTop: 12 }]}>URL Base da API</Text>
              <TextInput
                style={[styles.input, { color: colors.text, borderColor: colors.border }]}
                value={baseUrl}
                onChangeText={setBaseUrl}
                placeholder="https://api.exemplo.com/v1"
                placeholderTextColor="#64748b"
                autoCapitalize="none"
                editable={provider === 'custom'}
              />

              <Text style={[styles.label, { color: colors.text, marginTop: 12 }]}>Nome do Modelo</Text>
              <TextInput
                style={[styles.input, { color: colors.text, borderColor: colors.border }]}
                value={model}
                onChangeText={setModel}
                placeholder="ex: llama-3.3-70b-versatile"
                placeholderTextColor="#64748b"
                autoCapitalize="none"
              />

              {/* Sugerencias de modelos rápidos según el provider */}
              {PROVIDER_PRESETS[provider]?.suggestions.length > 0 && (
                <View style={styles.suggestionsWrapper}>
                  <Text style={styles.subtext}>Sugestões para {PROVIDER_PRESETS[provider].name}:</Text>
                  <View style={styles.suggestionRow}>
                    {PROVIDER_PRESETS[provider].suggestions.map((sug) => (
                      <TouchableOpacity
                        key={sug}
                        style={[styles.suggestionBadge, { backgroundColor: isDarkMode ? '#334155' : '#e2e8f0' }]}
                        onPress={() => {
                          triggerHaptic('impactLight');
                          setModel(sug);
                        }}
                      >
                        <Text style={[styles.suggestionText, { color: colors.text }]}>{sug}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}
            </View>
          )}
        </View>

        {/* Chave de API */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <TouchableOpacity
            style={styles.cardHeader}
            onPress={() => toggleSection('auth')}
          >
            <View style={styles.headerLeft}>
              <MaterialCommunityIcons name="key" size={22} color={colors.primary} />
              <Text style={[styles.cardTitle, { color: colors.text }]}>Autenticação (API Key)</Text>
            </View>
            <MaterialCommunityIcons
              name={expanded.auth ? 'chevron-up' : 'chevron-down'}
              size={20}
              color={colors.text}
            />
          </TouchableOpacity>

          {expanded.auth && (
            <View style={styles.cardBody}>
              <Text style={[styles.label, { color: colors.text }]}>API Key</Text>
              <View style={[styles.inputContainer, { borderColor: colors.border }]}>
                <TextInput
                  style={[styles.flexInput, { color: colors.text }]}
                  value={apiKey}
                  onChangeText={setApiKey}
                  secureTextEntry={secureEntry}
                  placeholder="Cole sua API key secreta..."
                  placeholderTextColor="#64748b"
                  autoCapitalize="none"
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
                    color="#64748b"
                  />
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={[styles.testBtn, { borderColor: colors.primary }]}
                onPress={handleTestConnection}
                disabled={isTesting}
              >
                {isTesting ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <>
                    <MaterialCommunityIcons name="connection" size={16} color={colors.primary} />
                    <Text style={[styles.testBtnText, { color: colors.primary }]}>
                      Testar Conexão (/models)
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Prompt do Sistema */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <TouchableOpacity
            style={styles.cardHeader}
            onPress={() => toggleSection('prompt')}
          >
            <View style={styles.headerLeft}>
              <MaterialCommunityIcons name="message-settings" size={22} color={colors.primary} />
              <Text style={[styles.cardTitle, { color: colors.text }]}>System Prompt</Text>
            </View>
            <MaterialCommunityIcons
              name={expanded.prompt ? 'chevron-up' : 'chevron-down'}
              size={20}
              color={colors.text}
            />
          </TouchableOpacity>

          {expanded.prompt && (
            <View style={styles.cardBody}>
              <Text style={[styles.label, { color: colors.text }]}>Instruções para a IA</Text>
              <TextInput
                style={[
                  styles.textArea,
                  { color: colors.text, borderColor: colors.border },
                ]}
                value={systemPrompt}
                onChangeText={setSystemPrompt}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
                placeholder="Ex: Você é um assistente útil e breve..."
                placeholderTextColor="#64748b"
              />
              <Text style={styles.subtext}>
                Nota: O SMS é limitado. Prompts curtos e instruções de brevidade no texto reduzem custos e aumentam a taxa de entrega.
              </Text>
            </View>
          )}
        </View>

        {/* Gatilho e Filtro */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <TouchableOpacity
            style={styles.cardHeader}
            onPress={() => toggleSection('trigger')}
          >
            <View style={styles.headerLeft}>
              <MaterialCommunityIcons name="filter-variant" size={22} color={colors.primary} />
              <Text style={[styles.cardTitle, { color: colors.text }]}>Filtro de Gatilho (Trigger)</Text>
            </View>
            <MaterialCommunityIcons
              name={expanded.trigger ? 'chevron-up' : 'chevron-down'}
              size={20}
              color={colors.text}
            />
          </TouchableOpacity>

          {expanded.trigger && (
            <View style={styles.cardBody}>
              <Text style={[styles.label, { color: colors.text }]}>Prefixo Gatilho</Text>
              <TextInput
                style={[styles.input, { color: colors.text, borderColor: colors.border }]}
                value={prefix}
                onChangeText={setPrefix}
                placeholder="default: Chat:"
                placeholderTextColor="#64748b"
              />

              <View style={styles.toggleRow}>
                <View style={styles.toggleText}>
                  <Text style={[styles.toggleTitle, { color: colors.text }]}>Case Sensitive</Text>
                  <Text style={styles.subtext}>Se ativado, exige maiúsculas idênticas.</Text>
                </View>
                <TouchableOpacity
                  style={[
                    styles.checkbox,
                    {
                      backgroundColor: caseSensitive ? colors.primary : 'transparent',
                      borderColor: colors.border,
                    },
                  ]}
                  onPress={() => {
                    triggerHaptic('impactLight');
                    setCaseSensitive(!caseSensitive);
                  }}
                >
                  {caseSensitive && <MaterialCommunityIcons name="check" size={16} color="#fff" />}
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        {/* Parâmetros da IA */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <TouchableOpacity
            style={styles.cardHeader}
            onPress={() => toggleSection('params')}
          >
            <View style={styles.headerLeft}>
              <MaterialCommunityIcons name="tune" size={22} color={colors.primary} />
              <Text style={[styles.cardTitle, { color: colors.text }]}>Parâmetros da IA</Text>
            </View>
            <MaterialCommunityIcons
              name={expanded.params ? 'chevron-up' : 'chevron-down'}
              size={20}
              color={colors.text}
            />
          </TouchableOpacity>

          {expanded.params && (
            <View style={styles.cardBody}>
              {/* Stepper Temperatura */}
              <View style={styles.stepperContainer}>
                <View style={styles.stepperInfo}>
                  <Text style={[styles.label, { color: colors.text }]}>Temperatura: {temperature}</Text>
                  <Text style={styles.subtext}>Mais criativo vs Mais preciso.</Text>
                </View>
                <View style={styles.stepperControls}>
                  <TouchableOpacity
                    style={[styles.stepBtn, { borderColor: colors.border }]}
                    onPress={() => {
                      triggerHaptic('impactLight');
                      setTemperature((t) => Math.max(0, Number((t - 0.1).toFixed(1))));
                    }}
                  >
                    <MaterialCommunityIcons name="minus" size={18} color={colors.text} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.stepBtn, { borderColor: colors.border }]}
                    onPress={() => {
                      triggerHaptic('impactLight');
                      setTemperature((t) => Math.min(2, Number((t + 0.1).toFixed(1))));
                    }}
                  >
                    <MaterialCommunityIcons name="plus" size={18} color={colors.text} />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Stepper Max Tokens */}
              <View style={styles.stepperContainer}>
                <View style={styles.stepperInfo}>
                  <Text style={[styles.label, { color: colors.text }]}>Max Tokens: {maxTokens}</Text>
                  <Text style={styles.subtext}>Tamanho máximo da resposta.</Text>
                </View>
                <View style={styles.stepperControls}>
                  <TouchableOpacity
                    style={[styles.stepBtn, { borderColor: colors.border }]}
                    onPress={() => {
                      triggerHaptic('impactLight');
                      setMaxTokens((t) => Math.max(50, t - 50));
                    }}
                  >
                    <MaterialCommunityIcons name="minus" size={18} color={colors.text} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.stepBtn, { borderColor: colors.border }]}
                    onPress={() => {
                      triggerHaptic('impactLight');
                      setMaxTokens((t) => Math.min(2000, t + 50));
                    }}
                  >
                    <MaterialCommunityIcons name="plus" size={18} color={colors.text} />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Stepper Limite do Histórico */}
              <View style={styles.stepperContainer}>
                <View style={styles.stepperInfo}>
                  <Text style={[styles.label, { color: colors.text }]}>Limite de Histórico: {historyLimit}</Text>
                  <Text style={styles.subtext}>Quantos SMS anteriores enviar no contexto.</Text>
                </View>
                <View style={styles.stepperControls}>
                  <TouchableOpacity
                    style={[styles.stepBtn, { borderColor: colors.border }]}
                    onPress={() => {
                      triggerHaptic('impactLight');
                      setHistoryLimit((t) => Math.max(1, t - 1));
                    }}
                  >
                    <MaterialCommunityIcons name="minus" size={18} color={colors.text} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.stepBtn, { borderColor: colors.border }]}
                    onPress={() => {
                      triggerHaptic('impactLight');
                      setHistoryLimit((t) => Math.min(20, t + 1));
                    }}
                  >
                    <MaterialCommunityIcons name="plus" size={18} color={colors.text} />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}
        </View>

        {/* Resposta de Erro SMS */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <TouchableOpacity
            style={styles.cardHeader}
            onPress={() => toggleSection('sms')}
          >
            <View style={styles.headerLeft}>
              <MaterialCommunityIcons name="alert-circle-outline" size={22} color={colors.primary} />
              <Text style={[styles.cardTitle, { color: colors.text }]}>SMS de Erro (Fallback)</Text>
            </View>
            <MaterialCommunityIcons
              name={expanded.sms ? 'chevron-up' : 'chevron-down'}
              size={20}
              color={colors.text}
            />
          </TouchableOpacity>

          {expanded.sms && (
            <View style={styles.cardBody}>
              <View style={styles.toggleRow}>
                <View style={styles.toggleText}>
                  <Text style={[styles.toggleTitle, { color: colors.text }]}>Enviar SMS de Erro</Text>
                  <Text style={styles.subtext}>Responde o remetente se a IA falhar.</Text>
                </View>
                <TouchableOpacity
                  style={[
                    styles.checkbox,
                    {
                      backgroundColor: sendErrorFallback ? colors.primary : 'transparent',
                      borderColor: colors.border,
                    },
                  ]}
                  onPress={() => {
                    triggerHaptic('impactLight');
                    setSendErrorFallback(!sendErrorFallback);
                  }}
                >
                  {sendErrorFallback && <MaterialCommunityIcons name="check" size={16} color="#fff" />}
                </TouchableOpacity>
              </View>

              {sendErrorFallback && (
                <>
                  <Text style={[styles.label, { color: colors.text, marginTop: 12 }]}>Mensagem de Fallback</Text>
                  <TextInput
                    style={[styles.input, { color: colors.text, borderColor: colors.border }]}
                    value={errorFallbackMessage}
                    onChangeText={setErrorFallbackMessage}
                    placeholder="ex: Desculpe, não consegui responder agora..."
                    placeholderTextColor="#64748b"
                  />
                </>
              )}
            </View>
          )}
        </View>

        {/* Zona de Perigo / Avançado */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <TouchableOpacity
            style={styles.cardHeader}
            onPress={() => toggleSection('danger')}
          >
            <View style={styles.headerLeft}>
              <MaterialCommunityIcons name="skull-outline" size={22} color="#ef4444" />
              <Text style={[styles.cardTitle, { color: '#ef4444' }]}>Zona de Perigo & Avançado</Text>
            </View>
            <MaterialCommunityIcons
              name={expanded.danger ? 'chevron-up' : 'chevron-down'}
              size={20}
              color="#ef4444"
            />
          </TouchableOpacity>

          {expanded.danger && (
            <View style={styles.cardBody}>
              <TouchableOpacity
                style={[styles.dangerBtn, { borderColor: '#cbd5e1' }]}
                onPress={handleExportLogs}
              >
                <MaterialCommunityIcons name="export-variant" size={18} color={colors.text} />
                <Text style={[styles.dangerBtnText, { color: colors.text }]}>Exportar Logs (JSON)</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.dangerBtn, { borderColor: '#cbd5e1', marginTop: 10 }]}
                onPress={() => {
                  triggerHaptic('impactHeavy');
                  Alert.alert(
                    'Limpar Histórico',
                    'Tem certeza de que deseja apagar todas as conversas gravadas localmente?',
                    [
                      { text: 'Cancelar', style: 'cancel' },
                      {
                        text: 'Apagar',
                        style: 'destructive',
                        onPress: () => {
                          clearMessages();
                          Alert.alert('Sucesso', 'Conversas apagadas.');
                        },
                      },
                    ]
                  );
                }}
              >
                <MaterialCommunityIcons name="trash-can-outline" size={18} color="#ef4444" />
                <Text style={[styles.dangerBtnText, { color: '#ef4444' }]}>Limpar Histórico de Mensagens</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.dangerBtn, { borderColor: '#cbd5e1', marginTop: 10 }]}
                onPress={() => {
                  triggerHaptic('impactHeavy');
                  Alert.alert(
                    'Limpar Logs',
                    'Tem certeza de que deseja apagar a lista de logs técnicos?',
                    [
                      { text: 'Cancelar', style: 'cancel' },
                      {
                        text: 'Apagar',
                        style: 'destructive',
                        onPress: () => {
                          clearLogs();
                          Alert.alert('Sucesso', 'Logs limpos.');
                        },
                      },
                    ]
                  );
                }}
              >
                <MaterialCommunityIcons name="text-box-remove-outline" size={18} color="#ef4444" />
                <Text style={[styles.dangerBtnText, { color: '#ef4444' }]}>Limpar Logs Técnicos</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.dangerBtn, { borderColor: '#ef4444', marginTop: 16 }]}
                onPress={handleReset}
              >
                <MaterialCommunityIcons name="alert-octagon" size={18} color="#ef4444" />
                <Text style={[styles.dangerBtnText, { color: '#ef4444', fontWeight: 'bold' }]}>
                  Resetar Todas as Configurações
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Botão de Salvar Sticky no Rodapé */}
      <View style={[styles.footer, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
        <TouchableOpacity
          style={[styles.saveBtn, { backgroundColor: colors.primary }]}
          onPress={handleSave}
        >
          <MaterialCommunityIcons name="content-save-outline" size={22} color="#fff" />
          <Text style={styles.saveBtnText}>Salvar Configurações</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 110,
  },
  card: {
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardTitle: {
    fontWeight: 'bold',
    fontSize: 15,
    marginLeft: 10,
  },
  cardBody: {
    marginTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#3341551a',
    paddingTop: 14,
  },
  label: {
    fontSize: 13,
    fontWeight: 'bold',
    marginBottom: 6,
  },
  subtext: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 4,
    lineHeight: 15,
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    height: 44,
    paddingHorizontal: 12,
    fontSize: 14,
    marginBottom: 10,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    height: 44,
    paddingHorizontal: 10,
    marginBottom: 10,
  },
  flexInput: {
    flex: 1,
    fontSize: 14,
    height: '100%',
  },
  eyeIcon: {
    padding: 6,
  },
  providerOptions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  providerBtn: {
    flex: 1,
    marginHorizontal: 3,
    borderWidth: 1,
    borderRadius: 8,
    height: 38,
    justifyContent: 'center',
    alignItems: 'center',
  },
  providerBtnText: {
    fontSize: 11,
  },
  suggestionsWrapper: {
    marginTop: 6,
  },
  suggestionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 4,
  },
  suggestionBadge: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    marginRight: 6,
    marginBottom: 6,
  },
  suggestionText: {
    fontSize: 11,
    fontWeight: '500',
  },
  testBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 10,
    height: 40,
    marginTop: 4,
  },
  testBtnText: {
    fontSize: 13,
    fontWeight: 'bold',
    marginLeft: 6,
  },
  textArea: {
    borderWidth: 1,
    borderRadius: 10,
    height: 90,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    marginBottom: 6,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 8,
  },
  toggleText: {
    flex: 1,
    marginRight: 16,
  },
  toggleTitle: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  checkbox: {
    width: 24,
    height: 24,
    borderWidth: 1.5,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 10,
  },
  stepperInfo: {
    flex: 1,
    marginRight: 16,
  },
  stepperControls: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 6,
  },
  dangerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    height: 42,
    paddingHorizontal: 14,
  },
  dangerBtnText: {
    fontSize: 13,
    marginLeft: 10,
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: 1,
    padding: 16,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  saveBtn: {
    flexDirection: 'row',
    height: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 15,
    marginLeft: 8,
  },
});
