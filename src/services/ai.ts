import { AIConfig, ChatTurn } from '../types';

async function fetchWithRetry(
  url: string,
  options: RequestInit,
  timeoutMs = 30000,
  maxRetries = 3
): Promise<Response> {
  let attempt = 0;

  while (true) {
    const controller = new AbortController();
    const timerId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
      });
      clearTimeout(timerId);

      // Si es un error 429 (Rate Limit), reintentamos con backoff exponencial
      if (response.status === 429 && attempt < maxRetries) {
        attempt++;
        const backoff = Math.pow(2, attempt) * 1000 + Math.random() * 1000; // 2s, 4s, 8s + jitter
        console.warn(
          `AI API Rate Limit (429). Retrying in ${Math.round(
            backoff
          )}ms... (Attempt ${attempt}/${maxRetries})`
        );
        await new Promise<void>((resolve) => setTimeout(() => resolve(), backoff));
        continue;
      }

      return response;
    } catch (err: any) {
      clearTimeout(timerId);
      
      if (err.name === 'AbortError') {
        throw new Error('Timeout da requisição excedeu 30s');
      }

      if (attempt < maxRetries) {
        attempt++;
        const backoff = Math.pow(2, attempt) * 1000 + Math.random() * 1000;
        console.warn(
          `AI API Request failed: ${err.message}. Retrying in ${Math.round(
            backoff
          )}ms... (Attempt ${attempt}/${maxRetries})`
        );
        await new Promise<void>((resolve) => setTimeout(() => resolve(), backoff));
        continue;
      }
      throw err;
    }
  }
}

export async function generateReply(
  cfg: AIConfig,
  userMessage: string,
  history: ChatTurn[]
): Promise<string> {
  // Limpiamos la URL para evitar barras duplicadas al final
  const cleanBaseUrl = cfg.baseUrl.replace(/\/+$/, '');
  const url = `${cleanBaseUrl}/chat/completions`;

  const messages = [
    { role: 'system', content: cfg.systemPrompt },
    ...history,
    { role: 'user', content: userMessage },
  ];

  const response = await fetchWithRetry(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cfg.apiKey}`,
    },
    body: JSON.stringify({
      model: cfg.model,
      messages,
      temperature: cfg.temperature,
      max_tokens: cfg.maxTokens,
    }),
  });

  if (response.status === 401) {
    throw new Error('API key inválida');
  }
  if (response.status === 402) {
    throw new Error('Créditos esgotados');
  }
    if (!response.ok) {
      let errorText = '';
      try {
        errorText = await response.text();
      } catch {}
      throw new Error(
        `Erro na API (${response.status}): ${errorText || response.statusText}`
      );
    }

  const data = await response.json();
  const reply = data.choices?.[0]?.message?.content;
  if (!reply) {
    throw new Error('Resposta da IA está vazia ou em formato inválido');
  }

  return reply.trim();
}
