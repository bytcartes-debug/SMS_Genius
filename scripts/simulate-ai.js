/**
 * SMS AI Auto-Reply - Simulador de Fluxo de SMS & IA
 * Este script roda diretamente no Node.js do seu computador sem compilação.
 * Ele usa a chave de testes da Groq fornecida para validar que a lógica da IA está funcionando.
 */

// Configurações padrão da simulação
const CONFIG = {
  apiKey: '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',
  baseUrl: 'https://api.groq.com/openai/v1',
  model: 'llama-3.3-70b-versatile',
  systemPrompt: 'Você é um assistente automático de SMS. Responda de forma direta, clara e curta (no máximo 3 frases), pois a resposta será enviada via SMS.',
  temperature: 0.7,
  maxTokens: 150,
  prefixoGatilho: 'Chat:',
};

// SMS simulados para testar
const TEST_SMS_LIST = [
  { from: '+5511999999999', body: 'Olá, tudo bem? Vi seu anúncio.' }, // Não deve acionar (sem prefixo)
  { from: '+5511999999999', body: 'Chat: Qual é a capital da França e qual é a maior cidade de lá?' }, // Deve acionar
  { from: '+5511888888888', body: 'chat: Como funciona o sol?', caseSensitive: false } // Deve acionar (caso seja insensível a maiúsculas)
];

async function callGroqAPI(prompt) {
  const url = `${CONFIG.baseUrl}/chat/completions`;
  const messages = [
    { role: 'system', content: CONFIG.systemPrompt },
    { role: 'user', content: prompt }
  ];

  console.log(`\n🤖 [IA] Enviando prompt para Groq (${CONFIG.model})...`);
  
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${CONFIG.apiKey}`
    },
    body: JSON.stringify({
      model: CONFIG.model,
      messages: messages,
      temperature: CONFIG.temperature,
      max_tokens: CONFIG.maxTokens
    })
  });

  if (response.status === 401) {
    throw new Error('Chave de API (API Key) inválida.');
  }

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Erro na API (${response.status}): ${text}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content?.trim();
}

async function processSimulatedSMS(sms) {
  console.log('\n--------------------------------------------------');
  console.log(`✉️ [SMS Recebido] De: ${sms.from} | Conteúdo: "${sms.body}"`);

  // 1. Validar se começa com o prefixo gatilho
  const trigger = CONFIG.prefixoGatilho;
  const startsWithTrigger = sms.body.toLowerCase().startsWith(trigger.toLowerCase());

  if (!startsWithTrigger) {
    console.log(`⚠️ [Ignorado] Mensagem não inicia com o gatilho "${trigger}". Lógica de IA ignorada.`);
    return;
  }

  // 2. Extrair a pergunta (remover o gatilho)
  const question = sms.body.substring(trigger.length).trim();
  console.log(`🎯 [Gatilho Detectado] Pergunta extraída: "${question}"`);

  // 3. Chamar a API da IA
  try {
    const startTime = Date.now();
    const reply = await callGroqAPI(question);
    const delay = ((Date.now() - startTime) / 1000).toFixed(2);

    console.log(`✅ [IA Sucesso] Resposta gerada em ${delay}s:`);
    console.log(`   👉 "${reply}"`);
    console.log(`📲 [SMS Enviado] Respondendo automaticamente para ${sms.from} via operadora...`);
  } catch (error) {
    console.error(`❌ [IA Erro] Falha ao gerar resposta: ${error.message}`);
  }
}

async function startSimulation() {
  console.log('🚀 === INICIANDO SIMULADOR DE SMS AI AUTO-REPLY ===');
  console.log(`Provedor: Groq | Modelo: ${CONFIG.model}`);
  console.log(`Prefixo Gatilho configurado: "${CONFIG.prefixoGatilho}"`);
  
  for (const sms of TEST_SMS_LIST) {
    await processSimulatedSMS(sms);
    // Pequena pausa entre simulações
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  
  console.log('\n==================================================');
  console.log('🎉 Simulação finalizada com sucesso!');
}

startSimulation();
