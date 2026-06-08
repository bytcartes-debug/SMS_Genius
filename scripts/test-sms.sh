#!/bin/bash

# Script de Teste de SMS via ADB para Emuladores Android
# Uso: ./test-sms.sh "[Mensagem]" "[Telefone]"

MESSAGE=${1:-"Chat: Olá, quem é você?"}
NUMBER=${2:-"+5511999998888"}

echo "--------------------------------------------------"
echo "SMS AI Auto-Reply - Simulador de SMS via ADB"
echo "--------------------------------------------------"
echo "Mensagem: $MESSAGE"
echo "Telefone: $NUMBER"
echo "--------------------------------------------------"

# Verificar se o adb está instalado
if ! command -v adb &> /dev/null
then
    echo "Erro: comando 'adb' não foi encontrado no PATH."
    echo "Certifique-se de configurar o ANDROID_HOME nas variáveis de ambiente."
    exit 1
fi

# Detectar emuladores conectados
EMULATORS=$(adb devices | grep "emulator" | cut -f1)

if [ -z "$EMULATORS" ]; then
    echo "Erro: Nenhum emulador Android ativo foi detectado."
    echo "Abra um emulador no Android Studio e tente novamente."
    exit 1
fi

# Se houver mais de um emulador, pega o primeiro
EMULATOR=$(echo "$EMULATORS" | head -n1)
echo "Usando emulador: $EMULATOR"

# Extrair a porta do emulador (ex: emulator-5554 -> 5554)
PORT=$(echo "$EMULATOR" | cut -d'-' -f2)

if [[ ! "$PORT" =~ ^[0-9]+$ ]]; then
    PORT=5554
fi

echo "Enviando SMS simulado para a porta do emulador $PORT..."
adb -s "$EMULATOR" emu sms send "$NUMBER" "$MESSAGE"

if [ $? -eq 0 ]; then
    echo "Sucesso: SMS simulado enviado com sucesso!"
    echo "Verifique as telas 'Mensagens' e 'Logs Técnicos' no aplicativo!"
else
    echo "Erro: Falha ao enviar comando de SMS ao emulador."
    echo "Dica: Em sistemas Windows/macOS, o console de controle do emulador pode exigir autenticação."
    echo "Consulte a documentação do Android Studio sobre auth do adb emu."
fi
