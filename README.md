# CallMed Web e Mobile

Este repositório mantém o frontend React/Vite da CallMed e inclui um aplicativo
React Native com Expo Router na mesma base de código. Ambos consomem a API
Flask do repositório `CallMed-backend`. As telas reutilizam os gradientes
índigo/violeta, detalhes ciano, ícones, marca e fontes Inter/Plus Jakarta Sans
de `CallMed`.

## Organização do frontend web

O fluxo web existente continua em uma única aplicação, sem adicionar uma
biblioteca de rotas. A interface e a lógica foram separadas por responsabilidade:

- `src/components/auth/`: autenticação e campos específicos do cadastro médico.
- `src/components/dashboard/`: cabeçalho, boas-vindas, matchmaking e agenda.
- `src/components/ui/`: botão e mensagens de feedback reutilizáveis.
- `src/services/`: autenticação, matchmaking e agendamentos; os endpoints e o
  contrato da API permanecem inalterados.
- `src/constants/` e `src/utils/`: opções médicas, datas e identificação de perfil.
- `src/styles/tokens.css`: cores, gradientes, tipografia, sombras, bordas e
  transições centrais da identidade CallMed.

O app Expo mantém suas telas e tema próprios em `src/mobile/`; esta organização
não altera seu fluxo nem suas dependências.

## Web local

Requisitos: Node.js 20+ e a API Flask em execução na porta 5000.

```powershell
npm install
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm run dev
```

Abra `http://localhost:5173`. `VITE_API_URL` deve apontar para a API com o
sufixo `/api`; o valor de exemplo aponta para `http://127.0.0.1:5000/api`.
Localmente, os três botões de demonstração usam o servidor `run_demo.py`.

Para mostrar os mesmos botões no site publicado, configure
o serviço Render `callmed-demo`, criado por `render.yaml`; o frontend usa
`https://callmed-demo.onrender.com/api` por padrão. Se o Render atribuir outro
domínio, defina `VITE_DEMO_API_URL` com a URL `/api` desse serviço. Ele usa
apenas dados fictícios em memória, não tem `MONGO_URI` e não se conecta ao
banco de produção. Nunca aponte a URL de demonstração para a API principal. A
API publicada continua autenticando usuários reais do MongoDB; os botões
sandbox autenticam somente no serviço isolado e suas alterações são
descartadas quando a instância reinicia.

## Publicação no Netlify

Conecte este repositório ao Netlify. O `netlify.toml` configura `npm run build`,
a pasta `dist` e o fallback para rotas do React. Configure a variável de build
`VITE_API_URL` com a URL HTTPS do serviço Render, terminada em `/api`.
Se o Render atribuir outro domínio ao serviço sandbox, configure
`VITE_DEMO_API_URL` com a URL `/api` desse serviço. Não aponte essa variável
para a API de produção.
O serviço Render precisa estar conectado ao MongoDB e o `CORS_ORIGINS` do
backend deve conter a origem pública do Netlify. Contas de demonstração não
são provisionadas no banco de produção; pacientes e médicos podem criar uma
conta pela tela, e o primeiro administrador precisa ser provisionado de forma
controlada no banco.

## Aplicativo Android/iOS com Expo

Copie `.env.mobile.example` para `.env` se ainda não existir, ajuste a URL da
API conforme o dispositivo, instale as dependências e inicie o Expo:

```powershell
npm install
if (-not (Test-Path .env)) { Copy-Item .env.mobile.example .env }
npm run mobile
```

O exemplo usa `http://10.0.2.2:5000/api` para o emulador Android conversar com
a API local no computador. Em um aparelho físico, troque
`EXPO_PUBLIC_API_URL` pelo endereço IP local do computador e mantenha ambos na
mesma rede Wi-Fi. Em produção, use a URL HTTPS real do Render. Acesse com um
emulador conectado ou o aplicativo Expo Go. `npm run mobile:export` valida e
gera o bundle Android em `dist-mobile/`, sem interferir no `dist/` usado pela
publicação web; não gera um APK instalável. A distribuição requer assinatura
e build com EAS.

O aplicativo oferece cadastro/login de pacientes e médicos, sessão armazenada
no SecureStore, perfil, matchmaking, pré-triagem conversacional do backend,
agendamento e cancelamento. A pré-triagem atual é baseada em regras, não em um
modelo de IA externo; não são necessárias chaves de IA no aplicativo.

No Render, configure `CORS_ORIGINS` com a origem HTTPS exata do Netlify, sem
caminho nem barra final. Configure também `MONGO_URI` e mantenha `SECRET_KEY`
como segredo do serviço; não coloque credenciais no frontend.
