import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Switch,
  useColorScheme,
  RefreshControl,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import ReactNativeHapticFeedback from 'react-native-haptic-feedback';
import { DeviceEventEmitter } from 'react-native';

import { RootStackParamList } from '../navigation/RootNavigator';
import { DarkThemeCustom, LightThemeCustom } from '../navigation/RootNavigator';
import { useSettingsStore } from '../store/settingsStore';
import { useMessagesStore, selectStats } from '../store/messagesStore';
import { useLogsStore } from '../store/logsStore';
import { getQueuedMessages } from '../services/sms';
import { SMSMessage } from '../types';

type NavigationProp = NativeStackNavigationProp<RootStackParamList, 'Main'>;

const hapticOptions = {
  enableVibrateFallback: true,
  ignoreAndroidSystemSettings: false,
};

export default function InboxScreen() {
  const navigation = useNavigation<NavigationProp>();
  const isDarkMode = useColorScheme() === 'dark';
  const colors = isDarkMode ? DarkThemeCustom.colors : LightThemeCustom.colors;

  const autoReplyEnabled = useSettingsStore((state) => state.autoReplyEnabled);
  const updateConfig = useSettingsStore((state) => state.updateConfig);
  const prefix = useSettingsStore((state) => state.prefix);

  const messages = useMessagesStore((state) => state.messages);
  const stats = useMessagesStore(selectStats);
  const addLog = useLogsStore((state) => state.addLog);

  const [refreshing, setRefreshing] = useState(false);

  const triggerHaptic = (type: any = 'impactLight') => {
    try {
      ReactNativeHapticFeedback.trigger(type, hapticOptions);
    } catch {}
  };

  // Agrupar mensajes en conversaciones (hilos)
  const threads = useMemo(() => {
    const map = new Map<
      string,
      {
        from: string;
        lastMessage: SMSMessage;
        messagesCount: number;
        unread: boolean;
      }
    >();

    // Ordenar cronológicamente para procesar en orden correcto
    const sorted = [...messages].sort((a, b) => a.timestamp - b.timestamp);

    sorted.forEach((msg) => {
      const thread = map.get(msg.from) || {
        from: msg.from,
        lastMessage: msg,
        messagesCount: 0,
        unread: false,
      };

      thread.messagesCount += 1;
      thread.lastMessage = msg;
      
      // Marcar como pendiente de lectura si el último mensaje es del remitente
      thread.unread = msg.role === 'user';
      map.set(msg.from, thread);
    });

    // Convertir a array y ordenar por la fecha del último mensaje (más nuevo primero)
    return Array.from(map.values()).sort(
      (a, b) => b.lastMessage.timestamp - a.lastMessage.timestamp
    );
  }, [messages]);

  const handleToggleAutoReply = (value: boolean) => {
    triggerHaptic('impactMedium');
    updateConfig({ autoReplyEnabled: value });
    addLog({
      level: 'info',
      type: 'permission',
      message: `Auto-reply alterado para: ${value ? 'ATIVADO' : 'DESATIVADO'}`,
    });
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    triggerHaptic('impactLight');
    try {
      const queued = await getQueuedMessages();
      if (queued && queued.length > 0) {
        addLog({
          level: 'info',
          type: 'sms_in',
          message: `Pull-to-refresh: Drenando ${queued.length} mensagens`,
        });
        queued.forEach((msg) => {
          DeviceEventEmitter.emit('onSmsReceived', msg);
        });
      }
    } catch (e: any) {
      console.error(e);
    } finally {
      setRefreshing(false);
    }
  };

  const handleSimulateSms = () => {
    triggerHaptic('impactMedium');
    Alert.alert(
      'Simular SMS Recebido',
      'Escolha um SMS de teste para disparar localmente:',
      [
        {
          text: 'Com gatilho (Pergunta)',
          onPress: () => {
            triggerHaptic('impactLight');
            DeviceEventEmitter.emit('onSmsReceived', {
              from: '+5511999998888',
              body: `${prefix} Qual a distância da Terra ao Sol?`,
              timestamp: Date.now(),
            });
          },
        },
        {
          text: 'Sem gatilho (Ignorado)',
          onPress: () => {
            triggerHaptic('impactLight');
            DeviceEventEmitter.emit('onSmsReceived', {
              from: '+5511999998888',
              body: 'Olá, tudo bem?',
              timestamp: Date.now(),
            });
          },
        },
        {
          text: 'Cancelar',
          style: 'cancel',
        },
      ]
    );
  };

  const getRelativeTime = (timestamp: number) => {
    const diff = Date.now() - timestamp;
    const mins = Math.floor(diff / 60000);
    const hours = Math.floor(mins / 60);
    const days = Math.floor(hours / 24);

    if (mins < 1) {
      return 'Agora';
    }
    if (mins < 60) {
      return `${mins}m atrás`;
    }
    if (hours < 24) {
      return `${hours}h atrás`;
    }
    return `${days}d atrás`;
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Switch de Auto-Reply Global */}
      <View
        style={[
          styles.switchContainer,
          {
            backgroundColor: colors.card,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <View style={styles.switchInfo}>
          <Text style={[styles.switchTitle, { color: colors.text }]}>
            Auto-Reply Ativo
          </Text>
          <Text style={styles.switchSub}>
            {autoReplyEnabled
              ? 'Respondendo SMS automaticamente'
              : 'Automação pausada temporariamente'}
          </Text>
        </View>
        <Switch
          value={autoReplyEnabled}
          onValueChange={handleToggleAutoReply}
          trackColor={{ false: '#767577', true: '#a5b4fc' }}
          thumbColor={autoReplyEnabled ? colors.primary : '#f4f3f4'}
        />
      </View>

      {/* Painel de Estatísticas */}
      <View style={styles.statsContainer}>
        <View
          style={[
            styles.statCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <MaterialCommunityIcons name="comment-text-multiple" size={20} color={colors.primary} />
          <Text style={[styles.statValue, { color: colors.text }]}>
            {stats.totalProcessed}
          </Text>
          <Text style={styles.statLabel}>Processadas</Text>
        </View>

        <View
          style={[
            styles.statCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <MaterialCommunityIcons name="checkbox-marked-circle" size={20} color="#10b981" />
          <Text style={[styles.statValue, { color: colors.text }]}>
            {stats.successRate}%
          </Text>
          <Text style={styles.statLabel}>Sucesso</Text>
        </View>

        <View
          style={[
            styles.statCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <MaterialCommunityIcons name="timer" size={20} color="#f59e0b" />
          <Text style={[styles.statValue, { color: colors.text }]}>
            {stats.avgResponseTime}s
          </Text>
          <Text style={styles.statLabel}>Tempo Médio</Text>
        </View>
      </View>

      {/* Lista de Conversas */}
      <FlatList
        data={threads}
        keyExtractor={(item) => item.from}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <MaterialCommunityIcons
              name="message-draw"
              size={80}
              color={isDarkMode ? '#1e293b' : '#cbd5e1'}
            />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              Nenhuma mensagem ainda
            </Text>
            <Text style={styles.emptySub}>
              As conversas interceptadas com o gatilho "{prefix}" aparecerão listadas aqui.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const initials = item.from
            .replace(/[^0-9a-zA-Z]/g, '')
            .slice(-2)
            .toUpperCase() || 'SMS';
          return (
            <TouchableOpacity
              style={[
                styles.threadCard,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                },
              ]}
              onPress={() => {
                triggerHaptic('impactLight');
                navigation.navigate('Conversation', { from: item.from });
              }}
              activeOpacity={0.7}
            >
              <View
                style={[
                  styles.avatar,
                  {
                    backgroundColor: item.unread
                      ? colors.primary
                      : isDarkMode
                      ? '#334155'
                      : '#e2e8f0',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.avatarText,
                    {
                      color: item.unread
                        ? '#fff'
                        : isDarkMode
                        ? '#94a3b8'
                        : '#475569',
                    },
                  ]}
                >
                  {initials}
                </Text>
              </View>

              <View style={styles.threadInfo}>
                <View style={styles.threadHeader}>
                  <Text style={[styles.threadTitle, { color: colors.text }]}>
                    {item.from}
                  </Text>
                  <Text style={styles.threadTime}>
                    {getRelativeTime(item.lastMessage.timestamp)}
                  </Text>
                </View>

                <View style={styles.threadBodyRow}>
                  <Text
                    style={[
                      styles.threadSnippet,
                      {
                        fontWeight: item.unread ? 'bold' : 'normal',
                        color: item.unread
                          ? colors.text
                          : '#64748b',
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {item.lastMessage.role === 'assistant' ? 'IA: ' : ''}
                    {item.lastMessage.body}
                  </Text>

                  {/* Status Indicator */}
                  {item.lastMessage.role === 'assistant' && (
                    <MaterialCommunityIcons
                      name={
                        item.lastMessage.status === 'sent'
                          ? 'check-all'
                          : item.lastMessage.status === 'error'
                          ? 'alert-circle'
                          : 'clock-outline'
                      }
                      size={16}
                      color={
                        item.lastMessage.status === 'sent'
                          ? '#10b981'
                          : item.lastMessage.status === 'error'
                          ? '#ef4444'
                          : '#f59e0b'
                      }
                      style={styles.statusIcon}
                    />
                  )}
                </View>
              </View>

              {item.unread && <View style={styles.unreadDot} />}
            </TouchableOpacity>
          );
        }}
      />

      {/* FAB de Testes Simulação */}
      <TouchableOpacity
        style={[styles.fab, { backgroundColor: colors.primary }]}
        onPress={handleSimulateSms}
        activeOpacity={0.8}
      >
        <MaterialCommunityIcons name="flask-outline" size={24} color="#fff" />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  switchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 1,
  },
  switchInfo: {
    flex: 1,
    marginRight: 16,
  },
  switchTitle: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  switchSub: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  statsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 16,
    justifyContent: 'space-between',
  },
  statCard: {
    width: '31%',
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 4,
  },
  statLabel: {
    fontSize: 10,
    color: '#64748b',
    marginTop: 2,
    fontWeight: '600',
  },
  listContent: {
    flexGrow: 1,
    padding: 16,
    paddingBottom: 80,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 80,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginTop: 16,
  },
  emptySub: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 18,
    paddingHorizontal: 32,
  },
  threadCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontWeight: 'bold',
    fontSize: 14,
  },
  threadInfo: {
    flex: 1,
    marginLeft: 12,
  },
  threadHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  threadTitle: {
    fontWeight: 'bold',
    fontSize: 15,
  },
  threadTime: {
    fontSize: 11,
    color: '#64748b',
  },
  threadBodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  threadSnippet: {
    fontSize: 13,
    flex: 1,
    marginRight: 8,
  },
  statusIcon: {
    marginLeft: 4,
  },
  unreadDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#6366f1',
    marginLeft: 8,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
});
