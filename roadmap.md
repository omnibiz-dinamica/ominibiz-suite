# Roadmap
- [ ] Verificar emails de férias; desbloqueio depende da correção DNS pelo responsável do domínio.
- [x] Corrigir e testar a duração de tarefas avulsas de vários dias sem perder a divisão por funcionários (25 testes focados e formulário autenticado; sem gravar dados).
- [x] Corrigir e verificar a preservação do ponto manual ao salvar o cliente.
- [x] Corrigir e verificar salvamento imediato de endereço e localização de cliente.
- [x] Cleanup TESTE-LOTE-% (170 tasks, 677 notifications + 508 audit rows via cascade)
- [x] Ensaios 07/10 e linha de base TESTE-ANTES (arquivada)
- [x] _notify v2 aplicada 08/10 06:46 UTC
- [x] Timeline v3 aplicada 08/10 ~06:55 UTC
- [x] Testes pós-aplicação (em transação desfeita) — tarefas, lote, férias, posse, série, latência, extensão manual
- [ ] Teste com sessões reais: Keila vê tarefa/notificação em poucos segundos (tempo real no telemóvel) — não executado
- [ ] Confirmar cron de 09/10 05:10 UTC com a nova função
- [ ] Depois: timeline UI + filtros kind='queue' no mesmo publish — aguarda decisão

## App móvel OmniBiz (Android/iOS) — pedido de 29/12/2026
Direção: quem abre é o funcionário no terreno, de relance — "estou a contar horas?" e "o que tenho hoje?". O mundo é o cartão de ponto: fundo claro #FAFBF5, tinta #18220F, e o lima #84B93C só no que está a decorrer e na ação principal (sempre com texto escuro). Letra do sistema, sem cartões brancos sobre cinzento; a aba Ponto abre no relógio do turno e no botão grande ao alcance do polegar.
- [x] Base da app em `expo/`: nome OmniBiz, pacote Android com.omnibiz.suite, tema Lima Vivo (claro e escuro), ícone, textos de permissão de GPS e câmara.
- [x] Operações da app no servidor (`src/routes/api/public/mobile`): getMe, listTasks, getTask, getPunchState, punchAction, listPunchHistory, listNotifications, markNotificationsRead, listPayslips, getPayslipLink, listMyDocuments — escritas e com tipos certos, ainda NÃO testadas com sessão real.
- [ ] Ligar o login (e-mail e senha, sessão guardada em segurança): correr o instalador supabase-auth-expo — só funciona depois de `expo/integrations/supabase/client.ts` ser gerado pela plataforma no início do próximo pedido.
- [ ] Ecrã de login + 4 abas (Ponto, Tarefas, Notificações, Perfil) com NativeTabs / Tabs web (skill expo-tab-bar), detalhe da tarefa, recibos e documentos, botão Sair; terminar sessão quando getMe devolver blocked.
- [ ] Ponto: GPS com expo-location no momento do toque; tratar códigos OUT_OF_RADIUS / NEEDS_JUSTIFICATION (pedir justificação) e ENTRY_ALREADY_OPEN.
- [ ] Relatório de entrega com fotos da câmara (expo-image-picker): operações de rascunho, envio de fotos por ligação assinada para o bucket task-delivery (corpo da API limitado a 1 MB), observações; assinatura e PDF ficam no site nesta versão.
- [ ] Testar tudo no Quick view com funcionario.teste@omnibiz.test e rever as operações com sessão real.
- [ ] Antes de publicar na loja: publicar o site (as operações têm de existir no endereço publicado), eliminação de conta na app (exigência Apple), página /privacy.
