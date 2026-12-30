import { useEffect, useState } from "react";
import { Pizza, UtensilsCrossed } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Foto do produto do Menu com alternativa: se não houver foto, ou se não carregar
 * (ex.: bucket sem acesso público), mostra o ícone em vez de uma imagem partida.
 */
export function MenuPhoto({
  src,
  isPizza,
  iconClassName = "h-9 w-9",
  className,
  loading = "lazy",
}: {
  src: string | null;
  isPizza: boolean;
  iconClassName?: string;
  className?: string;
  loading?: "lazy" | "eager";
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  if (!src || failed) {
    const Icon = isPizza ? Pizza : UtensilsCrossed;
    return (
      <div className={cn("flex h-full w-full items-center justify-center text-muted-foreground", className)}>
        <Icon className={cn(iconClassName, "opacity-50")} />
      </div>
    );
  }
  return <img src={src} alt="" loading={loading} onError={() => setFailed(true)} className={cn("h-full w-full object-cover", className)} />;
}
