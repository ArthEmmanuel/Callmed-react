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
  contrato existente é mantido, com `triagemId` opcional para conectar a
  pré-triagem ao matchmaking e ao agendamento.
- `src/utils/`: datas e identificação de perfil; especialidades vêm do catálogo da API.
- `src/styles/tokens.css`: cores, gradientes, tipografia, sombras, bordas e
  transições centrais da identidade CallMed.

O app Expo mantém suas telas e tema próprios em `src/mobile/`; a pré-triagem
também se conecta ao matchmaking e à consulta de horários da API, sem adicionar
dependências.

## Web local

Requisitos: Node.js 20+ e a API Flask em execução na porta 5000.

```powershell
npm install
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm run dev
```

Abra `http://localhost:5173`. `VITE_API_URL` deve apontar para a API com o
sufixo `/api`. O `.env.example` usa a URL de produção do serviço Railway; para
desenvolvimento local com `run_demo.py`, configure `VITE_API_URL=http://127.0.0.1:5000/api`.
O host antigo `callmed-backend.up.railway.app` pertence a outra aplicação e é
ignorado pelo frontend, mesmo que apareça em uma variável de build obsoleta.

No site publicado, os três botões autenticam na mesma API e no mesmo MongoDB
configurados para o projeto. Ative `DEMO_LOGIN_ENABLED=true` no serviço
principal da API e confirme que as contas de exemplo (senha `123456`) já
existem nesse banco. Elas não são criadas automaticamente. As alterações
feitas por essas contas ficam salvas no banco, inclusive as feitas pelo perfil
administrador; mantenha a opção desativada se o banco contiver dados reais.

## Publicação no Netlify

Conecte este repositório ao Netlify. O `netlify.toml` configura `npm run build`,
a pasta `dist` e o fallback para rotas do React. Configure a variável de build
`VITE_API_URL` com a URL HTTPS do serviço Railway `CallMed-backend`, terminada em
`/api` (atualmente `https://callmed-backend-production-9eac826b.up.railway.app/api`).
Se o Netlify ainda estiver com a URL antiga `callmed-backend.up.railway.app`,
atualize-a: esse domínio serve outra API e o código ignora esse valor para não
repetir a falha de conexão. Não é necessária uma URL de API separada para as
contas de demonstração. O backend deve permitir a origem pública do Netlify em
`CORS_ORIGINS`.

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
mesma rede Wi-Fi. O bundle publicado usa a API do Railway por padrão quando
`EXPO_PUBLIC_API_URL` não é informado; a URL `10.0.2.2` fica restrita ao modo de
desenvolvimento. Acesse com um emulador conectado ou o aplicativo Expo Go.
`npm run mobile:export` valida e
gera o bundle Android em `dist-mobile/`, sem interferir no `dist/` usado pela
publicação web; não gera um APK instalável. A distribuição requer assinatura
e build com EAS.

O aplicativo oferece cadastro/login de pacientes e médicos, sessão armazenada
no SecureStore, perfil, matchmaking, pré-triagem conversacional do backend,
agendamento e cancelamento. A conversa pode usar regras locais ou a resposta
dinâmica da OpenAI configurada no backend; a interface nunca chama o provedor
nem armazena uma chave de IA.

No Railway, configure `CORS_ORIGINS` com a origem HTTPS exata do Netlify, sem
caminho nem barra final. Configure também `MONGO_URI` e mantenha `SECRET_KEY`
como segredo do serviço; não coloque credenciais no frontend.

## Pré-triagem, matchmaking e agendamento

Web e Expo usam as conversas persistidas pela API. Quando a conversa chega a
`pending_matchmaking`, a busca envia `triagemId`; a API revalida o paciente e
o estado, consulta as especialidades atualmente cadastradas e só aceita uma
opção previamente sugerida pela triagem. Uma solicitação de consulta pode
persistir o mesmo `triagemId` em `agendamentos`, sem duplicar o relato clínico.
O paciente pode escolher uma especialidade sugerida diferente antes da busca.

A pré-triagem usa o mecanismo indicado pela API. No modo `rules`, o backend
declara que está usando regras locais; o adapter OpenAI só fica ativo após
configuração segura no Railway, consentimento e aprovação do tratamento de
dados. Não há chave configurada neste ambiente, portanto a interface não
declara que uma interpretação externa foi executada. Sugestões são
preliminares e requerem revisão profissional. Cartões mostram somente perfil,
foto, clínica, localização, modalidade e formação quando esses campos realmente
existem no registro; a correspondência exibida significa apenas que o perfil
tem a especialidade selecionada. Quando o cadastro não retorna profissionais,
a interface informa o estado vazio em vez de criar resultados.
Favoritos guardam somente IDs de profissionais nas configurações privadas do
usuário autenticado; não alteram a ordem nem a alegação de adequação clínica.

A busca tradicional na web e no Expo combina filtros por profissional,
especialidade cadastrada, clínica ativa, localização e modalidade existente nos
perfis. Os filtros de especialidade e clínica enviam IDs validados pelo backend.
Resultados são ordenados por relevância ou nome e paginados pela API; mudar um
filtro limpa os resultados anteriores até a nova busca ser concluída. A data
selecionada consulta a agenda real em endpoint separado e não remove
profissionais da busca por disponibilidade estimada.

A busca inteligente apresenta compatibilidade determinística calculada pelo
backend, com justificativas e dados não verificados. Os cartões podem ser
favoritados ou comparados em até três profissionais na interface web. A
porcentagem representa correspondência cadastral e de preferências, não
qualidade clínica. Nenhum favorito altera elegibilidade.

No Expo, Acessibilidade possui persistência no SecureStore do dispositivo e
sincronização com `/api/preferencias/acessibilidade`. O tamanho do texto,
espaçamento, tema, contraste e paleta são aplicados aos componentes compartilhados
e a aba de Acessibilidade está disponível para todos os perfis autenticados.

Os fluxos críticos web podem ser verificados com `npm run test:e2e`. O script usa
Playwright diretamente, servidores locais de teste isolados e dados controlados
do repositório em memória; não realiza chamadas reais ao banco ou a serviços externos.
Na revisão atual, o fluxo completo passou para paciente, médico, administrador,
filtros, acessibilidade e responsividade em múltiplas larguras.

A busca web e mobile pode informar bairro/região, raio aproximado e filtrar
explicitamente por gênero profissional declarado. Essa seleção inicia uma nova
busca na primeira página; somente perfis com gênero declarado compatível são
incluídos e perfis sem declaração reconhecida não são classificados por nome
ou título. O navegador solicita geolocalização
somente após ação do usuário; no Expo a permissão é solicitada pelo módulo
`expo-location`. Negar ou não disponibilizar localização não bloqueia a busca
manual por cidade/bairro. O frontend não transforma ausência de gênero ou
coordenadas em uma conclusão sobre o profissional.

A área de consultas usa `AgendaCalendar` no painel web para modos mês, semana,
dia e lista. Administrador filtra profissionais, clínicas, especialidades,
status e dados de demonstração; médico vê somente sua agenda; paciente vê apenas
os próprios agendamentos. No Expo, a tela de consultas oferece navegação
compacta por dia, semana, mês e lista. O calendário identifica estados com texto
e não apenas com cores.

A rota de disponibilidade consulta a data escolhida, mas a API atualmente usa
uma grade padrão CallMed e verifica conflitos com agendamentos registrados; não
há escala individual de cada médico nem localização/modalidade consistentes no
modelo atual. Horários exibidos precisam ser confirmados com a clínica.


---

## CallMed complete: dashboard + Matchmaking + PRESENCIAL/ONLINE + dados demonstrativos + Consultas

### Stack (verificada)
- Backend `CallMed-backend`: Flask + PyMongo, `app.py`, `controllers`, `services`, `repositories`, `models`, `routes`, `scripts`. `InMemoryRepository`. 
- Frontend `Callmed-react`: React 19 + Vite + Expo. `src`,`app`,`api.js`,`services`,`CarePortal`,`HomeOverview`,`MatchmakingPanel`,`AgendaCalendar`,`ProfessionalProfilePanel`,`styles.css`. 
- Banco `CallMed-Banco-de-dados`: `database.py`, `MongoClient`, coleções + `disponibilidades`. 

### Execução
Backend `python app.py` (`SECRET_KEY`,`MONGO_URI`,`DB_NAME`,`CORS_ORIGINS`; `.env` não commitado; `CALLMED` `ENABLE_DEMO_DATA=false` prod). Frontend `npm install`, `VITE_API_URL=http://127.0.0.1:5000/api`, `npm run dev`. `VITE_API_URL`. 

### Modalidades canônicas
`PRESENCIAL` / `ONLINE`. `services/modality.py` ↔ `src/utils/modality.js`. `modalidades`+`modalidade`. presencial/online/ambos. `PRESENCIAL` clínica vinculada; `ONLINE` sem clínica; `_doctor_offers`; `_scheduled_slots` `modalidade`; matchmaking `modalidade`; `_normalize_modality`; invalid→400. 

### Matchmaking
`POST /api/matchmaking`. `_get_patient`,`_active_specialty_catalog`,`_doctor_specialties`,`_doctor_clinics`,`_scheduled`,`get_availability`,`_hidden`,`status=ativo`, filtering pre-scoring,`MATCH_WEIGHTS 35/25/20/10/10+`,`_compatibility`,`criterios`,`nota`,`pagina/por_pagina/total/total_paginas`,`ordenacao`,`_normalize_match_text`,`_contains_filter`,`_validated`,`_public`,`isDemo`,`verificado=false`,**não inventa**. 

### Base demonstrativa (seed idempotente)
`services/demo_dataset.py::build_demo_dataset`. **30 médicos, 10 clínicas, 16 especialidades, 53 grades, 33 profissional-clínica, 84 disponibilidades, +24 agendamentos + notificações.** `isDemo`+`is_demo`+`dataOrigin=demo`+`origem=demo`+`demoCode`,`crmValidado=false`,`verificado=false`,`DEMO-REG`,`@demo.callmed.test`,`(00)`,**sem dado pessoal real**,**Perfil demonstrativo**,**não verificado**. `PRESENCIAL`/`ONLINE`. 

```powershell
python scripts/seed_demo_data.py --dry-run
$env:ENABLE_DEMO_DATA="true"; $env:MONGO_URI="..."; $env:DB_NAME="callmed_test"
python scripts/seed_demo_data.py
python scripts/seed_demo_data.py --verify
```
**Idempotente `demoCode`,2× sem duplicar,preserva reais,nunca apaga/sobrescreve,nunca toca usuários/agendamentos reais,transacional,`production` block,`ENABLE_DEMO_DATA`,não automático.** legado `scripts/seed_demo_agenda.py`,`build_demo_fixtures`,`e2e_server`,`run_demo`. 

### Dashboard
`HomeOverview`. contadores reais `doctors/clinics/specialties/appointments`,`directoryLoading→…`,`directoryErrors→—`,**não 0**,`greetingName user`,`_dedup`,`isDemo`,não hardcode,`_scenario`,**texto integral,`min-width:0`,`overflow-wrap`,`max-width`,`overflow-x`,`@media`,`flex`,`grid`,`@media480`,responsivo,modo claro/escuro**,`directoryReloadKey`,`onRetry`. 

### Consultas
`AgendaCalendar`. `modalidade` `Todas/PRESENCIAL/ONLINE`,`status` `Todos/...`,`STATUS_META`,`_normalize`,`_schedule`,`_emit`,`get_calendar`,`reagendado/concluido/cancelado`,`reagendadas/concluídas/canceladas`,`bloqueios`,**seletores legíveis**,`PRESENCIAL/ONLINE`,`_scheduled`. 

### Segurança/LGPD
`.env`,`.gitignore`,`token_required`,`_authorize`,`sanitize`,`_apply`,`crm` strip,`_is_real`,**demo não verificado**,**sem real-notif**,`_emit`,`production`,`no force/reset/clean`,`no secret`. 

### Testes
`python -m unittest discover -s . -p "test_*.py"` (183 OK); `npm test` (18 OK); `npm run build`; `npm run test:e2e` (Playwright completo aprovado). docs `FEATURE_INVENTORY`,`PROJECT_ARCHITECTURE`,`UX_UI_AUDIT`,`QUALITY_AND_TEST_REPORT`,`SECURITY_AUDIT`,`APPOINTMENTS_AUDIT`,`MATCHMAKING_DATA_AUDIT`,`FUNCTIONALITY_PRESERVATION_MATRIX`,`modalidades_e_matchmaking`,`dados_ficticios`.

### Git
`origin ArthEmmanuel/CallMed-backend`,`origin ArthEmmanuel/Callmed-react`,`origin Iury-Gabriel1/CallMed-Banco-de-dados`,`main`. `git fetch`,`no force`,`no reset --hard`,`no clean`,`no drop`,`no reset`. 
