import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";
import { readable } from "@/lib/layout";
import { space } from "@/lib/theme";

const SECTIONS: { title: string; body: string }[] = [
  {
    title: "O que é a app",
    body: "A app OmniBiz é usada por funcionários de empresas que utilizam o OmniBiz para registar o ponto, ver as tarefas do dia, receber notificações e consultar recibos e documentos. A conta é criada pela empresa; a app não cria contas.",
  },
  {
    title: "Dados que a app trata",
    body: "Dados da conta: e-mail, nome, cargo, telefone e empresa.\nPonto: horas de entrada, pausa, retomada e saída, e a tarefa a que pertencem.\nLocalização: a posição do telemóvel é lida só no momento em que toca para bater o ponto, e fica guardada junto desse registo. A app não segue a localização em segundo plano.\nFotos: as fotos que tira ou escolhe para o relatório de entrega de uma tarefa, e as observações que escreve.\nNotificações, recibos de vencimento e documentos que a empresa associa à sua conta.",
  },
  {
    title: "Para que servem",
    body: "Os dados servem para a sua empresa gerir o registo de horas, as tarefas e os relatórios de entrega, e para lhe mostrar a si essa informação. A app não mostra publicidade nem usa os dados para a seguir entre apps.",
  },
  {
    title: "Quem os recebe",
    body: "Os dados ficam no serviço OmniBiz e são vistos por si e pelos gestores da sua empresa, conforme as permissões definidas por ela. As fotos do relatório de entrega fazem parte do relatório entregue ao cliente da empresa.",
  },
  {
    title: "Permissões do telemóvel",
    body: "Localização: pedida quando bate o ponto. Câmara e fotos: pedidas quando junta fotos a um relatório de entrega. Pode recusar; nesse caso o ponto fica registado sem localização (a empresa pode exigi-la) e as fotos não são juntas.",
  },
  {
    title: "A sua conta",
    body: "A sessão fica guardada em segurança no telemóvel até tocar em Sair. A conta e os registos pertencem à empresa que a criou: para corrigir ou apagar dados, ou para encerrar a conta, fale com o gestor da sua empresa.",
  },
];

export default function PrivacyPolicyScreen() {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ ...readable, paddingHorizontal: space.margin, paddingTop: space.inset, paddingBottom: insets.bottom + space.group }}
    >
      {SECTIONS.map((section) => (
        <View key={section.title} className="gap-stack pb-group">
          <Text accessibilityRole="header" className="text-[22px] font-bold leading-[28px] text-foreground">
            {section.title}
          </Text>
          <Text className="text-[17px] leading-[24px] text-foreground">{section.body}</Text>
        </View>
      ))}
    </ScrollView>
  );
}
