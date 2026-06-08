import React, { useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  useColorScheme,
  Alert,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import ReactNativeHapticFeedback from 'react-native-haptic-feedback';

import { RootStackParamList } from '../navigation/RootNavigator';
import { DarkThemeCustom, LightThemeCustom } from '../navigation/RootNavigator';
import { useMessagesStore } from '../store/messagesStore';
import { useSettingsStore } from '../store/settingsStore';
import { useLogsStore } from '../store/logsStore';
import { sendSms } from '../services/sms';
import { generateReply } from '../services/ai';
import SmsModule from '../native/SmsModule';
import { SMSMessage } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Conversation'>;

const hapticOptions = {
  enableVibrateFallback: true,
  ignoreAndroidSystemSettings: false,
};

export default function ConversationScreen({ route, navigation }: Props) {
  const { from } = route.params;
  const isDarkMode = useColorScheme() === 'dark';
  const colors = isDarkMode ? DarkThemeCustom.colors : LightThemeCustom.colors;

  const messages = useMessagesStore((state) => state.messages);
  const updateMessage = useMessagesStore((state) => state.updateMessage);
  const deleteMessage = useMessagesStore((state) => state.deleteMessage);
  const getHistory = useMessagesStore((state) => state.getHistory);
  const addLog = useLogsStore((state) => state.addLog);

  const flatListRef = useRef<FlatList>(null);

  const triggerHaptic = (type: any = 'impactLight') => {
    try {
      ReactNativeHapticFeedback.trigger(type, hapticOptions);
    } catch {}
  };

  // Filtrar los mensajes de este número de teléfono específico
  const threadMessages = useMemo(() => {
    return messages
      .filter((m) => m.from === from)
      .sort((a, b) => a.timestamp - b.timestamp);
  }, [messages, from]);

  // Chequear si la IA está actualmente procesando alguna respuesta en este hilo
  const isTyping = useMemo(() => {
    return threadMessages.some(
      (m) => m.role === 'assistant' && (m.status === 'pending' || m.status === 'processing')
    );
  }, [threadMessages]);

  useEffect(() => {
    navigation.setOptions({
      title: from,
    });
  }, [from, navigation]);

  // Scroll automático al fondo cuando cambian los mensajes
  useEffect(() => {
    if (threadMessages.length > 0) {
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [threadMessages.length, isTyping]);

  const handleLongPress = (item: SMSMessage) => {
    triggerHaptic('impactMedium');
    Alert.alert(
      'Opções da Mensagem',
      'Escolha uma ação para esta mensagem:',
      [
        {
          text: 'Copiar Texto',
          onPress: () => {
            triggerHaptic('impactLight');
            SmsModule.copyToClipboard(item.body);
            Alert.alert('Sucesso', 'Mensagem copiada para a área de transferência!');
          },
        },
        item.role === 'assistant' && item.status === 'error'
          ? {
              text: 'Reenviar Resposta (IA)',
              onPress: () => handleRegenerate(item.id),
            }
          : {
              text: 'Resparar via SMS Manual',
              onPress: () => {
                triggerHaptic('impactLight');
                Alert.alert(
                  'Enviar SMS Manual',
                  `Deseja reenviar o SMS com esta resposta para o destinatário ${from}?`,
                  [
                    { text: 'Cancelar', style: 'cancel' },
                    {
                      text: 'Confirmar Envio',
                      onPress: async () => {
                        try {
                          addLog({
                            level: 'info',
                            type: 'sms_out',
                            message: `Manual resend: Iniciando envio de SMS para ${from}`,
                          });
                          await sendSms(from, item.body);
                          Alert.alert('Sucesso', 'SMS reenviado manualmente!');
                          updateMessage(item.id, { status: 'sent' });
                        } catch (e: any) {
                          Alert.alert('Erro', `Falha ao enviar: ${e.message}`);
                        }
                      },
                    },
                  ]
                );
              },
            },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: () => {
            triggerHaptic('impactMedium');
            deleteMessage(item.id);
          },
        },
        { text: 'Cancelar', style: 'cancel' },
      ].filter(Boolean) as any
    );
  };

  const handleRegenerate = async (msgId: string) => {
    triggerHaptic('impactMedium');
    const assistantMsg = messages.find((m) => m.id === msgId);
    if (!assistantMsg) return;

    // Buscar el mensaje de usuario que precede a esta respuesta
    const precedingUserMsg = messages
      .filter(
        (m) =>
          m.from === from &&
          m.role === 'user' &&
          m.timestamp < assistantMsg.timestamp
      )
      .sort((a, b) => b.timestamp - a.timestamp)[0];

    if (!precedingUserMsg) {
      Alert.alert(
        'Erro',
        'Não foi possível encontrar a mensagem correspondente do usuário para regenerar.'
      );
      return;
    }

    const config = useSettingsStore.getState();
    const history = getHistory(from, config.historyLimit);

    try {
      updateMessage(msgId, {
        body: 'Regenerando resposta...',
        status: 'processing',
      });
      addLog({
        level: 'info',
        type: 'ai_call',
        message: `Regenerando resposta para ${from} (Modelo: ${config.model})`,
      });

      // Remover prefijo para query limpia
      const queryClean = precedingUserMsg.body
        .trim()
        .substring(config.prefix.length)
        .trim();

      const aiReply = await generateReply(
        {
          baseUrl: config.baseUrl,
          apiKey: config.apiKey,
          model: config.model,
          systemPrompt: config.systemPrompt,
          temperature: config.temperature,
          maxTokens: config.maxTokens,
        },
        queryClean,
        history
      );

      updateMessage(msgId, {
        body: aiReply,
        status: 'sent',
        modelUsed: config.model,
      });

      addLog({
        level: 'info',
        type: 'sms_out',
        message: `Enviando resposta regenerada via SMS para ${from}`,
      });

      await sendSms(from, aiReply);

    } catch (err: any) {
      const errorMsg = err.message || 'Erro de rede';
      updateMessage(msgId, {
        body: `Falha na regeneração: ${errorMsg}`,
        status: 'error',
      });
      addLog({
        level: 'error',
        type: 'ai_call',
        message: `Falha ao regenerar resposta para ${from}`,
        details: errorMsg,
      });

      if (config.sendErrorFallback && config.errorFallbackMessage) {
        try {
          await sendSms(from, config.errorFallbackMessage);
        } catch {}
      }
    }
  };

  const getFormatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    const hours = date.getHours().toString().padStart(2, '0');
    const mins = date.getMinutes().toString().padStart(2, '0');
    return `${hours}:${mins}`;
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={90}
    >
      <FlatList
        ref={flatListRef}
        data={threadMessages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => {
          const isUser = item.role === 'user';
          return (
            <TouchableOpacity
              onLongPress={() => handleLongPress(item)}
              activeOpacity={0.9}
              style={[
                styles.messageRow,
                { justifyContent: isUser ? 'flex-end' : 'flex-start' },
              ]}
            >
              {!isUser && (
                <View
                  style={[
                    styles.miniAvatar,
                    {
                      backgroundColor: isDarkMode ? '#1e293b' : '#e2e8f0',
                    },
                  ]}
                >
                  <MaterialCommunityIcons
                    name="robot"
                    size={16}
                    color={colors.primary}
                  />
                </View>
              )}

              <View style={styles.messageBubbleWrapper}>
                <View
                  style={[
                    styles.bubble,
                    {
                      backgroundColor: isUser
                        ? colors.primary
                        : isDarkMode
                        ? '#1e293b'
                        : '#f1f5f9',
                      borderBottomRightRadius: isUser ? 2 : 16,
                      borderBottomLeftRadius: isUser ? 16 : 2,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.messageText,
                      {
                        color: isUser
                          ? '#fff'
                          : isDarkMode
                          ? '#f8fafc'
                          : '#0f172a',
                      },
                    ]}
                  >
                    {item.body}
                  </Text>
                  
                  {/* Pequeña fila inferior para hora y status */}
                  <View style={styles.bubbleFooter}>
                    <Text
                      style={[
                        styles.timeText,
                        { color: isUser ? '#c7d2fe' : '#64748b' },
                      ]}
                    >
                      {getFormatTime(item.timestamp)}
                    </Text>
                    {!isUser && item.status && (
                      <MaterialCommunityIcons
                        name={
                          item.status === 'sent'
                            ? 'check-all'
                            : item.status === 'error'
                            ? 'alert-circle'
                            : 'clock-outline'
                        }
                        size={14}
                        color={
                          item.status === 'sent'
                            ? '#10b981'
                            : item.status === 'error'
                            ? '#ef4444'
                            : '#f59e0b'
                        }
                        style={{ marginLeft: 4 }}
                      />
                    )}
                  </View>
                </View>

                {/* Tag de Modelo debajo de burbujas de IA exitosas */}
                {!isUser && item.modelUsed && (
                  <Text style={styles.modelTag}>
                    Gerado via: {item.modelUsed}
                  </Text>
                )}

                {/* Botón de reintento si falló */}
                {!isUser && item.status === 'error' && (
                  <TouchableOpacity
                    style={[
                      styles.regenerateBtn,
                      { borderColor: colors.border },
                    ]}
                    onPress={() => handleRegenerate(item.id)}
                  >
                    <MaterialCommunityIcons
                      name="refresh"
                      size={14}
                      color={colors.primary}
                    />
                    <Text
                      style={[styles.regenerateText, { color: colors.primary }]}
                    >
                      Regenerar resposta
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </TouchableOpacity>
          );
        }}
        ListFooterComponent={
          isTyping ? (
            <View style={styles.typingRow}>
              <View
                style={[
                  styles.miniAvatar,
                  {
                    backgroundColor: isDarkMode ? '#1e293b' : '#e2e8f0',
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name="robot"
                  size={16}
                  color={colors.primary}
                />
              </View>
              <View
                style={[
                  styles.typingBubble,
                  {
                    backgroundColor: isDarkMode ? '#1e293b' : '#f1f5f9',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.typingText,
                    { color: isDarkMode ? '#94a3b8' : '#64748b' },
                  ]}
                >
                  IA está pensando...
                </Text>
              </View>
            </View>
          ) : null
        }
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  listContent: {
    padding: 16,
    paddingBottom: 24,
  },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginVertical: 8,
    maxWidth: '85%',
    alignSelf: 'flex-start', // Por defecto a la izquierda, el row invierte a la derecha
  },
  messageBubbleWrapper: {
    marginLeft: 8,
    marginRight: 8,
    alignItems: 'flex-start',
  },
  bubble: {
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 14,
    maxWidth: '100%',
  },
  messageText: {
    fontSize: 14,
    lineHeight: 19,
  },
  bubbleFooter: {
    flexDirection: 'row',
    alignSelf: 'flex-end',
    alignItems: 'center',
    marginTop: 4,
  },
  timeText: {
    fontSize: 9,
  },
  miniAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modelTag: {
    fontSize: 10,
    color: '#64748b',
    marginTop: 3,
    marginLeft: 4,
    fontWeight: '500',
  },
  regenerateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 4,
    paddingHorizontal: 8,
    marginTop: 6,
    alignSelf: 'flex-start',
  },
  regenerateText: {
    fontSize: 11,
    fontWeight: 'bold',
    marginLeft: 4,
  },
  typingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 8,
    paddingLeft: 2,
  },
  typingBubble: {
    borderRadius: 16,
    borderBottomLeftRadius: 2,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginLeft: 8,
  },
  typingText: {
    fontSize: 13,
    fontStyle: 'italic',
  },
});
