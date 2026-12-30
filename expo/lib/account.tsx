import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { AppState } from "react-native";

import { getMe, type GetMeOutput } from "@/lib/api.gen";
import { signOut } from "@/lib/supabase-auth";

interface Account {
  me: GetMeOutput | null;
  timeZone: string;
  reload: () => Promise<void>;
}

const AccountContext = createContext<Account>({ me: null, timeZone: "Europe/Lisbon", reload: async () => {} });

// Mostrado no ecrã de entrada depois de a app terminar a sessão de uma conta desativada.
let blockedNotice = false;
export function takeBlockedNotice(): boolean {
  const shown = blockedNotice;
  blockedNotice = false;
  return shown;
}

export function AccountProvider({ signedIn, children }: { signedIn: boolean; children: ReactNode }) {
  const [me, setMe] = useState<GetMeOutput | null>(null);

  const reload = useCallback(async () => {
    try {
      const next = await getMe();
      if (next.blocked) {
        blockedNotice = true;
        setMe(null);
        await signOut();
        return;
      }
      setMe(next);
    } catch {
      // Sem ligação: os ecrãs mostram o seu próprio estado de erro e voltam a tentar.
    }
  }, []);

  useEffect(() => {
    if (!signedIn) {
      setMe(null);
      return;
    }
    void reload();
    // Conta desativada entretanto: confirma-se sempre que a app volta à frente.
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void reload();
    });
    return () => sub.remove();
  }, [signedIn, reload]);

  const value = useMemo(() => ({ me, timeZone: me?.timeZone ?? "Europe/Lisbon", reload }), [me, reload]);
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount(): Account {
  return useContext(AccountContext);
}
