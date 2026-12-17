import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { ArrowRight, ClipboardList, Clock, Bell, Shield, Sparkles, Users } from "lucide-react";
import { useTheme } from "@/lib/theme";
import { Moon, Sun } from "lucide-react";
import { useT } from "@/i18n";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "OmniBiz | Gestão operacional" },
    { name: "description", content: "Centralize clientes, tarefas, equipas e folha de ponto no OmniBiz." },
    { property: "og:title", content: "OmniBiz | Gestão operacional" },
    { property: "og:description", content: "Centralize clientes, tarefas, equipas e folha de ponto no OmniBiz." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Landing,
});

const features = [
  { icon: ClipboardList, title: "Planejamento de Trabalho", desc: "Crie, atribua e acompanhe tarefas com status operacional claro." },
  { icon: Clock, title: "Folha de Ponto", desc: "Início e conclusão por evento, sem loops e sem polling." },
  { icon: Bell, title: "Notificações em Tempo Real", desc: "Deep links e ações diretas, sem fricção." },
  { icon: Users, title: "Hierarquia Multiempresa", desc: "Super Admin, Gestor e Funcionário com isolamento total." },
  { icon: Shield, title: "Regras no Backend", desc: "Lógica centralizada. A interface nunca decide o que importa." },
  { icon: Sparkles, title: "Pronto para IA", desc: "Estrutura preparada para assistente operacional e automações." },
];

function Landing() {
  const { theme, toggle } = useTheme();
  const { t } = useT();
  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* 30/11/2026: no telemóvel o nome "OmniBiz" ficava por baixo do seletor de idioma.
          Abaixo de 640px o seletor mostra a sigla (PT/EN/NL/FR); o nome fica sempre visível. */}
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-6 sm:py-5">
        <div className="flex min-w-0 items-center gap-2">
          <img src="/logo-mark.png" alt="Dinâmica Solução" className="h-8 w-8 shrink-0 object-contain" />
          <span className="truncate font-display text-xl font-semibold tracking-tight">OmniBiz</span>
        </div>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <span className="sm:hidden">
            <LanguageSwitcher compact className="[&>svg]:hidden" />
          </span>
          <span className="hidden sm:inline">
            <LanguageSwitcher />
          </span>
          <Button variant="ghost" size="icon" onClick={toggle} aria-label={t("Tema")}>
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
          <Button asChild><Link to="/login">{t("Entrar")}</Link></Button>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-6 pt-16 pb-24 md:pt-24 md:pb-32">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-success" /> {t("Operação inteligente para empresas modernas")}
          </div>
          <h1 className="font-display text-5xl font-semibold leading-[1.05] tracking-tight md:text-7xl">
            {t("A operação da sua empresa,")}{" "}
            <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">{t("centralizada")}</span>.
          </h1>
          <p className="mt-6 text-lg text-muted-foreground md:text-xl">
            {t("OmniBiz ajuda empresas de limpeza, restaurantes, delivery e outros segmentos a centralizar rotinas, acompanhar equipes e reduzir falhas operacionais com automações controladas.")}
          </p>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <Button size="lg" asChild>
              <Link to="/login">{t("Acessar plataforma")} <ArrowRight className="ml-2 h-4 w-4" /></Link>
            </Button>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            {t("Plataforma por convite — fale com nossa equipe para provisionar sua empresa.")}
          </p>
        </div>

        <div className="mt-24 grid gap-4 md:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="rounded-2xl border border-border bg-card p-6 transition-colors hover:border-primary/40">
              <div className="mb-4 grid h-10 w-10 place-items-center rounded-lg bg-primary/10 text-primary-ink">
                <f.icon className="h-5 w-5" />
              </div>
              <h3 className="font-display text-lg font-semibold">{t(f.title)}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{t(f.desc)}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-border py-8 text-center text-sm text-muted-foreground">
        © {new Date().getFullYear()} OmniBiz · {t("Plataforma SaaS multiempresa")}
      </footer>
    </div>
  );
}
