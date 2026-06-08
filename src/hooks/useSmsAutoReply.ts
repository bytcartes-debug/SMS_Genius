import { useEffect, useRef } from 'react';
import { useSettingsStore } from '../store/settingsStore';
import { useMessagesStore } from '../store/messagesStore';
import { useLogsStore } from '../store/logsStore';
import { subscribeToSms, sendSms, getQueuedMessages } from '../services/sms';
import { generateReply } from '../services/ai';
import { SmsPayload } from '../types';

export function useSmsAutoReply() {
  const addLog = useLogsStore((state) => state.addLog);
  const addMessage = useMessagesStore((state) => state.addMessage);
  const updateMessage = useMessagesStore((state) => state.updateMessage);
  const getHistory = useMessagesStore((state) => state.getHistory);

  const processIncomingSms = async (payload: SmsPayload) => {
    const { from, body, timestamp } = payload;
    
    // Obter dados novos da store diretamente para evitar cierres obsoletos (stale closures)
    const config = useSettingsStore.getState();
    
    addLog({
      level: 'info',
      type: 'sms_in',
      message: `SMS recebido de ${from}`,
      details: body,
    });

    if (!config.autoReplyEnabled) {
      addLog({
        level: 'info',
        type: 'sms_in',
        message: `Auto-reply inativo. SMS de ${from} ignorado.`,
      });
      return;
    }

    const trimmedBody = body.trim();
    const matchesPrefix = config.caseSensitive
      ? trimmedBody.startsWith(config.prefix)
      : trimmedBody.toLowerCase().startsWith(config.prefix.toLowerCase());

    if (!matchesPrefix) {
      addLog({
        level: 'info',
        type: 'sms_in',
        message: `SMS de ${from} ignorado (não começa com "${config.prefix}").`,
      });
      return;
    }

    // Extrair a mensagem útil após o prefixo
    const query = trimmedBody.substring(config.prefix.length).trim();
    
    addLog({
      level: 'info',
      type: 'sms_in',
      message: `Gatilho "${config.prefix}" detectado para ${from}`,
      details: `Conteúdo útil: "${query}"`,
    });

    // 1. Salvar mensagem do remetente
    addMessage({
      from,
      body,
      timestamp,
      role: 'user',
      status: 'sent',
    });

    // 2. Salvar balão de digitação da IA como 'pending'
    const replyId = addMessage({
      from,
      body: 'Processando resposta da IA...',
      timestamp: Date.now(),
      role: 'assistant',
      status: 'pending',
    });

    try {
      updateMessage(replyId, { status: 'processing' });

      if (!config.apiKey) {
        throw new Error('Chave da API de IA não configurada.');
      }

      // Buscar histórico ordenado dos últimos N turnos
      const history = getHistory(from, config.historyLimit);

      addLog({
        level: 'info',
        type: 'ai_call',
        message: `Chamando IA para ${from} (Modelo: ${config.model})`,
        details: `Histórico enviado: ${history.length} turnos.\nPrompt: "${query}"`,
      });

      // Chamar API de IA
      const aiReply = await generateReply(
        {
          baseUrl: config.baseUrl,
          apiKey: config.apiKey,
          model: config.model,
          systemPrompt: config.systemPrompt,
          temperature: config.temperature,
          maxTokens: config.maxTokens,
        },
        query,
        history
      );

      addLog({
        level: 'info',
        type: 'ai_call',
        message: `IA respondeu com sucesso para ${from}`,
        details: aiReply,
      });

      // Atualizar dados da resposta em tela local
      updateMessage(replyId, {
        body: aiReply,
        status: 'sent',
        modelUsed: config.model,
      });

      // Enviar SMS de resposta nativo
      addLog({
        level: 'info',
        type: 'sms_out',
        message: `Enviando SMS de resposta para ${from}`,
      });

      await sendSms(from, aiReply);

      addLog({
        level: 'info',
        type: 'sms_out',
        message: `SMS respondido com sucesso para ${from}.`,
      });

    } catch (err: any) {
      const errorMsg = err.message || 'Erro desconhecido';
      
      addLog({
        level: 'error',
        type: 'ai_call',
        message: `Erro ao processar mensagem para ${from}`,
        details: errorMsg,
      });

      // Exibir erro na conversa
      updateMessage(replyId, {
        body: `Falha no processamento: ${errorMsg}`,
        status: 'error',
      });

      // Enviar SMS de fallback de erro se habilitado
      if (config.sendErrorFallback && config.errorFallbackMessage) {
        try {
          addLog({
            level: 'warn',
            type: 'sms_out',
            message: `Enviando SMS de erro de fallback para ${from}`,
          });
          await sendSms(from, config.errorFallbackMessage);
        } catch (smsErr: any) {
          addLog({
            level: 'error',
            type: 'sms_out',
            message: `Falha ao enviar SMS de fallback para ${from}`,
            details: smsErr.message,
          });
        }
      }
    }
  };

  const isProcessingRef = useRef(false);

  useEffect(() => {
    // 1. Drenar mensagens pendentes recebidas em background (Killed state)
    const drainBackgroundQueue = async () => {
      if (isProcessingRef.current) {
        return;
      }
      isProcessingRef.current = true;
      
      try {
        const queued = await getQueuedMessages();
        if (queued && queued.length > 0) {
          addLog({
            level: 'info',
            type: 'sms_in',
            message: `Drenando fila de background: ${queued.length} SMS pendentes.`,
          });
          
          for (const msg of queued) {
            await processIncomingSms(msg);
          }
        }
      } catch (err: any) {
        addLog({
          level: 'error',
          type: 'sms_in',
          message: 'Erro ao ler fila nativa de background',
          details: err.message,
        });
      } finally {
        isProcessingRef.current = false;
      }
    };

    drainBackgroundQueue();

    // 2. Escutar eventos recebidos enquanto o app está rodando
    const subscription = subscribeToSms((payload) => {
      processIncomingSms(payload);
    });

    return () => {
      subscription.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
