import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  useColorScheme,
  Share,
  ScrollView,
  Alert,
  Platform,
} from 'react-native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import ReactNativeHapticFeedback from 'react-native-haptic-feedback';

import { DarkThemeCustom, LightThemeCustom } from '../navigation/RootNavigator';
import { useLogsStore } from '../store/logsStore';
import { LogEntry } from '../types';

const hapticOptions = {
  enableVibrateFallback: true,
  ignoreAndroidSystemSettings: false,
};

export default function LogsScreen() {
  const isDarkMode = useColorScheme() === 'dark';
  const colors = isDarkMode ? DarkThemeCustom.colors : LightThemeCustom.colors;

  const { logs, clearLogs } = useLogsStore();
  const [selectedLevel, setSelectedLevel] = useState<string>('all');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  const triggerHaptic = (type: any = 'impactLight') => {
    try {
      ReactNativeHapticFeedback.trigger(type, hapticOptions);
    } catch {}
  };

  const levels = [
    { id: 'all', label: 'Todos Níveis' },
    { id: 'info', label: 'Info' },
    { id: 'warn', label: 'Avisos' },
    { id: 'error', label: 'Erros' },
  ];

  const types = [
    { id: 'all', label: 'Todos Tipos' },
    { id: 'sms_in', label: 'SMS Entrante' },
    { id: 'sms_out', label: 'SMS Saída' },
    { id: 'ai_call', label: 'Chamada IA' },
    { id: 'permission', label: 'Permissões' },
  ];

  // Filtragem dinâmica de logs
  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      const matchLevel = selectedLevel === 'all' || log.level === selectedLevel;
      const matchType = selectedType === 'all' || log.type === selectedType;
      return matchLevel && matchType;
    });
  }, [logs, selectedLevel, selectedType]);

  const handleExportLogs = async () => {
    triggerHaptic('impactMedium');
    if (filteredLogs.length === 0) {
      Alert.alert('Logs Vazios', 'Nenhum log corresponde aos filtros ativos.');
      return;
    }

    try {
      const logsText = filteredLogs
        .map((log) => {
          const date = new Date(log.timestamp).toLocaleTimeString();
          const levelTag = `[${log.level.toUpperCase()}]`;
          const typeTag = `[${log.type.toUpperCase()}]`;
          return `${date} ${levelTag}${typeTag}: ${log.message}${
            log.details ? `\nDetails: ${log.details}` : ''
          }`;
        })
        .join('\n\n');

      await Share.share({
        title: 'SMS AI Audit Logs',
        message: logsText,
      });
    } catch (e: any) {
      Alert.alert('Erro ao Compartilhar', e.message);
    }
  };

  const handleClearLogs = () => {
    triggerHaptic('impactHeavy');
    Alert.alert(
      'Limpar Logs',
      'Tem certeza de que deseja apagar todos os logs técnicos registrados?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Apagar',
          style: 'destructive',
          onPress: () => {
            clearLogs();
            setExpandedLogId(null);
          },
        },
      ]
    );
  };

  const toggleLogExpand = (id: string) => {
    triggerHaptic('impactLight');
    setExpandedLogId((prev) => (prev === id ? null : id));
  };

  const getLogIcon = (type: LogEntry['type']) => {
    switch (type) {
      case 'sms_in':
        return 'message-arrow-left';
      case 'sms_out':
        return 'message-arrow-right';
      case 'ai_call':
        return 'robot';
      case 'permission':
        return 'shield-key';
      default:
        return 'text-box-outline';
    }
  };

  const getLevelColor = (level: LogEntry['level']) => {
    switch (level) {
      case 'error':
        return '#ef4444'; // Red
      case 'warn':
        return '#f59e0b'; // Yellow
      case 'info':
      default:
        return '#6366f1'; // Indigo
    }
  };

  const getFormatTime = (timestamp: number) => {
    const d = new Date(timestamp);
    const h = d.getHours().toString().padStart(2, '0');
    const m = d.getMinutes().toString().padStart(2, '0');
    const s = d.getSeconds().toString().padStart(2, '0');
    return `${h}:${m}:${s}`;
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Botões de Filtros: Nível */}
      <View style={[styles.filterBar, { borderBottomColor: colors.border }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {levels.map((lvl) => {
            const isSelected = selectedLevel === lvl.id;
            return (
              <TouchableOpacity
                key={lvl.id}
                style={[
                  styles.filterBadge,
                  {
                    backgroundColor: isSelected ? colors.primary : colors.card,
                    borderColor: isSelected ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => {
                  triggerHaptic('impactLight');
                  setSelectedLevel(lvl.id);
                }}
              >
                <Text
                  style={[
                    styles.filterBadgeText,
                    { color: isSelected ? '#fff' : colors.text },
                  ]}
                >
                  {lvl.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Botões de Filtros: Tipo */}
      <View style={[styles.filterBar, { borderBottomColor: colors.border, paddingTop: 4 }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {types.map((tp) => {
            const isSelected = selectedType === tp.id;
            return (
              <TouchableOpacity
                key={tp.id}
                style={[
                  styles.filterBadge,
                  {
                    backgroundColor: isSelected ? colors.primary : colors.card,
                    borderColor: isSelected ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => {
                  triggerHaptic('impactLight');
                  setSelectedType(tp.id);
                }}
              >
                <Text
                  style={[
                    styles.filterBadgeText,
                    { color: isSelected ? '#fff' : colors.text },
                  ]}
                >
                  {tp.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Lista de Logs */}
      <FlatList
        data={filteredLogs}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <MaterialCommunityIcons
              name="clipboard-text-outline"
              size={70}
              color={isDarkMode ? '#1e293b' : '#cbd5e1'}
            />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              Nenhum log correspondente
            </Text>
            <Text style={styles.emptySub}>
              Logs técnicos aparecerão aqui assim que as mensagens de SMS começarem a ser processadas.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const isExpanded = expandedLogId === item.id;
          const levelColor = getLevelColor(item.level);
          return (
            <View
              style={[
                styles.logCard,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                },
              ]}
            >
              <TouchableOpacity
                style={styles.logHeader}
                onPress={() => toggleLogExpand(item.id)}
                activeOpacity={0.8}
              >
                {/* Indicador de Tipo com cor de Nível */}
                <View style={[styles.iconBadge, { backgroundColor: `${levelColor}1a` }]}>
                  <MaterialCommunityIcons
                    name={getLogIcon(item.type)}
                    size={18}
                    color={levelColor}
                  />
                </View>

                <View style={styles.logInfo}>
                  <Text style={[styles.logMsg, { color: colors.text }]} numberOfLines={2}>
                    {item.message}
                  </Text>
                  <Text style={styles.logMeta}>
                    {getFormatTime(item.timestamp)} •{' '}
                    <Text style={{ color: levelColor }}>{item.type.toUpperCase()}</Text>
                  </Text>
                </View>

                {item.details && (
                  <MaterialCommunityIcons
                    name={isExpanded ? 'chevron-up' : 'chevron-down'}
                    size={18}
                    color={colors.text}
                  />
                )}
              </TouchableOpacity>

              {/* Detalhes Monospace Expandidos */}
              {isExpanded && item.details && (
                <View
                  style={[
                    styles.detailsBox,
                    {
                      backgroundColor: isDarkMode ? '#0f172a' : '#f8fafc',
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.detailsText,
                      { color: isDarkMode ? '#94a3b8' : '#334155' },
                    ]}
                  >
                    {item.details}
                  </Text>
                </View>
              )}
            </View>
          );
        }}
      />

      {/* Botões de Ação na Base */}
      <View style={[styles.footer, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
        <TouchableOpacity
          style={[styles.footerBtn, { borderColor: colors.primary }]}
          onPress={handleExportLogs}
        >
          <MaterialCommunityIcons name="share-variant-outline" size={20} color={colors.primary} />
          <Text style={[styles.footerBtnText, { color: colors.primary }]}>Exportar Logs</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.footerBtn, { borderColor: '#ef4444' }]}
          onPress={handleClearLogs}
        >
          <MaterialCommunityIcons name="delete-sweep-outline" size={20} color="#ef4444" />
          <Text style={[styles.footerBtnText, { color: '#ef4444' }]}>Limpar Todos</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  filterBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 6,
    borderBottomWidth: 1,
  },
  filterBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    marginRight: 8,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterBadgeText: {
    fontSize: 12,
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
  logCard: {
    borderWidth: 1,
    borderRadius: 12,
    marginBottom: 8,
    padding: 12,
  },
  logHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logInfo: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  logMsg: {
    fontSize: 13,
    fontWeight: 'bold',
    lineHeight: 17,
  },
  logMeta: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 4,
  },
  detailsBox: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    marginTop: 12,
  },
  detailsText: {
    fontFamily: Platform.OS === 'ios' ? 'Courier New' : 'monospace',
    fontSize: 11,
    lineHeight: 15,
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    borderTopWidth: 1,
    padding: 14,
    justifyContent: 'space-between',
  },
  footerBtn: {
    flexDirection: 'row',
    width: '48%',
    height: 44,
    borderWidth: 1.5,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  footerBtnText: {
    fontSize: 13,
    fontWeight: 'bold',
    marginLeft: 6,
  },
});
