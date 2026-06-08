# SMS AI Auto-Reply

Aplicativo móvel desenvolvido em **React Native CLI (bare workflow)** que escuta mensagens de SMS recebidas no Android, filtra aquelas que começam com um prefixo gatilho configurável (ex: `Chat:`), busca uma resposta inteligente através de APIs de IA compatíveis com o padrão OpenAI (como Groq, OpenAI, OpenRouter, Together AI) e responde de volta automaticamente ao remetente via SMS.

> [!NOTE]
> **Compatibilidade iOS:** O Apple iOS bloqueia por questões de privacidade e segurança o acesso programático de leitura e envio automatizado de SMS. Portanto, o aplicativo compila e abre perfeitamente no iOS, mas exibe um aviso informando que a automação de SMS está disponível **apenas no Android**.

---

## 🛠️ Pré-requisitos & Instalação do Ambiente

Para compilar e rodar o projeto localmente no Windows, você precisa configurar os seguintes requisitos de sistema:

### 1. Java JDK 17
* O Gradle do React Native 0.85/0.74 exige a versão **JDK 17** para compilação estável.
* Baixe e instale o JDK 17 (por exemplo, Eclipse Temurin ou Oracle).
* Configure a variável de ambiente `JAVA_HOME` apontando para a pasta de instalação do JDK.

### 2. Android Studio & SDK
* Baixe e instale o **Android Studio**.
* No Android Studio, vá em **SDK Manager** e garanta que instalou:
  - Android SDK Platform **API 34** (Upside Down Cake).
  - Android SDK Build-Tools **34** (ou mais recente).
  - Android SDK Command-line Tools (latest).
* Crie a variável de ambiente **`ANDROID_HOME`** apontando para o diretório do seu SDK (geralmente `C:\Users\<SeuUsuario>\AppData\Local\Android\Sdk`).
* Adicione no seu `PATH` do sistema:
  - `%ANDROID_HOME%\platform-tools`
  - `%ANDROID_HOME%\tools`
  - `%ANDROID_HOME%\cmdline-tools\latest\bin`

### 3. Permissões do PowerShell (Windows)
Se o Windows bloquear a execução de scripts do NPM/React Native no terminal, execute no PowerShell como Administrador:
```powershell
Set-ExecutionPolicy RemoteSigned -Scope CurrentUser
```

---

## 🚀 Como Executar o Projeto

1. **Instale as dependências de desenvolvimento Node.js:**
   ```bash
   npm install
   ```

2. **Inicie o Metro Bundler (Servidor JS):**
   ```bash
   npm start
   ```

3. **Compilar e rodar no dispositivo Android (Emulador ou físico via USB):**
   * Certifique-se de que o emulador está aberto ou o celular físico está com a "Depuração USB" ativa (`adb devices` deve listar o aparelho).
   * Em outro console, execute:
   ```bash
   npx react-native run-android
   ```

---

## 📦 Como Gerar o APK de Produção (Release)

Para gerar o arquivo `.apk` final otimizado, assinado com chaves de teste para instalar no seu aparelho sem precisar de computador conectado:

1. Acesse a pasta do projeto Android no terminal:
   ```bash
   cd android
   ```
2. Execute o assistente de build do Gradle:
   ```bash
   ./gradlew assembleRelease
   ```
3. O APK gerado estará localizado na pasta:
   `android/app/build/outputs/apk/release/app-release.apk`

---

## 🧪 Como Testar a Automação de SMS

### Método A: Usando a Simulação Embutida (Sem Outro Telefone)
Na tela inicial **Mensagens (Inbox)**, há um botão flutuante de engrenagem científica (**FAB com ícone de balão de ensaio**).
1. Clique no botão.
2. Selecione se quer disparar um SMS com gatilho (`Chat: Pergunta`) ou sem gatilho.
3. O app simulará a chegada do SMS nativo, fará a chamada de IA e gravará a resposta diretamente na tela de mensagens e nos logs.

### Método B: Injetando SMS Real no Emulador via ADB
Tendo o emulador aberto, execute o script bash criado em `./scripts/test-sms.sh`:
```bash
./scripts/test-sms.sh "Chat: Quem é o criador do Linux?" "+5511999998888"
```
*Caso não utilize terminal bash, você pode rodar o comando manual do ADB no prompt do CMD/PowerShell:*
```cmd
adb emu sms send +5511999998888 "Chat: Quem é o criador do Linux?"
```

---

## 🔍 Solução de Problemas Comuns (Troubleshooting)

### 1. O app foi encerrado e parou de responder aos SMS recebidos
* **Causa**: Gerenciamento agressivo de bateria de fabricantes (como Xiaomi/MIUI, Huawei, Samsung, Oppo).
* **Soluções**:
  - Vá nas configurações do sistema Android > Aplicativos > **SMS AI Auto-Reply**.
  - Em **Bateria/Economia de energia**, mude para **"Sem restrições"**.
  - Permita que o aplicativo use a opção **"Início Automático" (Auto-start / Autostart)** para que o receiver nativo possa ser acordado pelo sistema ao receber um SMS.
  - Bloqueie o app na tela de aplicativos recentes (ícone de cadeado).

### 2. Erro de compilação Gradle no terminal
* **Java incompatível**: Verifique se o comando `java -version` aponta para a versão 17. Java 22 ou versões anteriores ao 17 geram incompatibilidade com o gradle compilador.
* **Falta de licenças do SDK**: Execute `sdkmanager --licenses` no terminal para aceitar os termos do Android SDK se solicitado.

### 3. Falha de Envio de SMS
* Certifique-se de que o chip SIM do aparelho físico possui saldo ativo para envio de mensagens.
* No emulador, certifique-se de que a rede telefônica móvel virtual está operacional.

---

## 📁 Estrutura do Projeto

* `android/` - Código fonte nativo Android escrito em Kotlin. Possui o `SmsReceiver` (escuta), `SmsForegroundService` (mantém o processo ativo no Android 8+) e o `SmsModule` (bridge de comunicação).
* `src/` - Código lógico em TypeScript.
  - `App.tsx` - Wrapper de inicialização e injeção do hook global.
  - `types.ts` - Tipagens estritas das mensagens, configurações e logs.
  - `navigation/` - Navegação por Native Stack e Bottom Tabs.
  - `store/` - Gerenciadores de estado com Zustand e AsyncStorage/EncryptedStorage.
  - `services/` - Conectores da API de IA e bridges de permissão e SMS nativos.
  - `screens/` - Telas de Inbox (Lista), Conversa (iMessage bubble), Configurações (Avançado/Presets) e Logs Técnicos.
