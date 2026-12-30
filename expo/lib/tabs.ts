import type { AndroidSymbol, SFSymbol } from "expo-symbols";

export interface AppTab {
  name: string;
  title: string;
  sf: { default: SFSymbol; selected: SFSymbol };
  md: AndroidSymbol;
  web: AndroidSymbol;
}

// A única lista de abas: os dois layouts (telemóvel e Quick view) leem-na daqui.
export const tabs: AppTab[] = [
  { name: "index", title: "Ponto", sf: { default: "clock", selected: "clock.fill" }, md: "schedule", web: "schedule" },
  { name: "tasks", title: "Tarefas", sf: { default: "checklist", selected: "checklist" }, md: "checklist", web: "checklist" },
  { name: "notifications", title: "Notificações", sf: { default: "bell", selected: "bell.fill" }, md: "notifications", web: "notifications" },
  { name: "profile", title: "Perfil", sf: { default: "person", selected: "person.fill" }, md: "person", web: "person" },
];

// O lima puro não se lê como texto sobre fundo claro: a aba escolhida usa o verde escuro do tema no claro.
export const accent = { light: "#3e5a1a", dark: "#88bb44" } as const;
export const accentTint = { light: "#dcebc4", dark: "#2e3d1c" } as const;
