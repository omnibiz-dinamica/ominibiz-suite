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
- [x] Login com e-mail e senha, sessão guardada em segurança, 4 abas (Ponto, Tarefas, Notificações, Perfil), detalhe da tarefa, recibos, documentos, política de privacidade e Sair; conta desativada termina a sessão.
- [x] Ponto com GPS no momento do toque, motivo quando fora do local, e a saída conclui a tarefa (task_transition), como no site.
- [x] Fotos (câmara ou galeria) e observações do relatório de entrega; perguntas, assinatura, PDF e envio ficam no site.
- [x] Testado no Quick view com funcionario.teste (30/12/2026). Ficaram 3 tarefas "Teste da app móvel (apagar)" na empresa Grupo V-clean TESTE: têm histórico de ponto e o sistema não deixa apagá-las.
- [ ] Verificar num telemóvel real (iPhone e Android): câmara, localização e barra de abas nativa só foram vistas no Quick view.
- [ ] Antes de publicar na loja: publicar o site (as operações têm de existir no endereço publicado); página /privacy pública e o seu endereço na ficha das lojas; faltam na política o nome do responsável, um contacto e o prazo de conservação dos dados.
- [ ] Depois: notificações push, pedido de autorização para tarefas ausentes, entrada/saída manual e funcionamento sem rede (hoje só no site).
