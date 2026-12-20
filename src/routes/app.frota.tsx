import { createFileRoute, Link, Outlet, useChildMatches } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useFormDraft } from "@/lib/form-draft";
import { DraftNotice } from "@/components/form-draft/DraftNotice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Car, Fuel, CreditCard, Plus, History, X, Pencil, Power, Trash2, Search, Check } from "lucide-react";
import { searchVehicles } from "@/lib/fleet/vehicle-search";
import { FUEL_NOTE_MAX, fuelAmount, fuelInputProblem } from "@/lib/fleet/fuel-record";
import { fromLocalInput, toLocalInput } from "@/lib/punch-admin";
import { useCompanyTimeZone } from "@/lib/company-time";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, ModalBody, ModalFooter, ModalHeader } from "@/components/ui/dialog";
import { PhotoPicker } from "@/components/PhotoPicker";
import {
  VEHICLE_BRANDS,
  VEHICLE_KIND_LABELS,
  VEHICLE_KINDS,
  mergeCatalog,
  OTHER_SENTINEL,
  type CatalogRow,
} from "@/lib/vehicle-brands";


interface VehicleFormDraft extends Record<string, unknown> {
  plate: string;
  kind: string;
  brand: string;
  model: string;
  year: string;
  km: string;
  fuelTypeV: string;
  status?: string;
}

function useLocalFormDraft(values: VehicleFormDraft, initial: VehicleFormDraft, open: boolean,
  apply: (values: VehicleFormDraft) => void, reopen: () => void,
  recordId?: string, baseUpdatedAt?: string | null) {
  const { user, currentCompanyId } = useAuth();
  const dirty = JSON.stringify(values) !== JSON.stringify(initial);
  const draft = useFormDraft<VehicleFormDraft>({
    formId: "vehicle-form", recordId, baseUpdatedAt,
    userId: user?.id, companyId: currentCompanyId, dirty,
  });
  const applied = useRef(false);
  const restoredValues = useRef<VehicleFormDraft | null>(null);
  const skipSave = useRef(false);
  const blocked = useRef(false);
  useEffect(() => {
    if (draft.restored === null || applied.current) return;
    applied.current = true;
    restoredValues.current = draft.restored;
    skipSave.current = true;
    if (!draft.conflict) apply(draft.restored);
    if (!recordId && draft.restoredOpen) reopen();
  }, [draft.restored, draft.conflict, draft.restoredOpen, recordId]);
  useEffect(() => {
    if (skipSave.current) { skipSave.current = false; return; }
    if (blocked.current || (draft.conflict && restoredValues.current)) return;
    if (dirty) draft.save(values, { open });
  }, [values.plate, values.kind, values.brand, values.model, values.year, values.km, values.fuelTypeV, values.status, open, dirty, draft.save]);
  return {
    clear: () => { blocked.current = true; draft.clear(); },
    resume: () => { blocked.current = false; },
    notice: draft.savedAt !== null ? <DraftNotice savedAt={draft.savedAt}
      conflict={draft.conflict} onDiscard={() => { blocked.current = true; draft.clear(); restoredValues.current = null; apply(initial); }}
      onUseDraft={() => {
        if (restoredValues.current) {
          blocked.current = false;
          apply(restoredValues.current);
          restoredValues.current = null;
        }
      }} /> : null,
  };
}

export const Route = createFileRoute("/app/frota")({ component: FrotaPage });

type Vehicle = {
  id: string; company_id: string; plate: string; brand: string | null; model: string | null;
  year: number | null; current_km: number; fuel_type: string; kind: string; status: string;
  plate_photo_path: string | null; updated_at?: string | null;
};
type Assignment = { id: string; vehicle_id: string; user_id: string };
type FuelCard = {
  id: string; number: string; label: string | null; photo_path: string | null; status: string;
};
type CardVehicle = { id: string; card_id: string; vehicle_id: string };
type CardUser = { id: string; card_id: string; user_id: string };
type FuelRecord = {
  id: string; vehicle_id: string; driver_id: string; card_id: string | null;
  km: number; liters: number; amount: number; price_per_liter: number | null;
  purpose: "profissional" | "pessoal";
  pump_photo_path: string | null; plate_photo_path: string | null; recorded_at: string;
  note: string | null;
};

async function uploadFleetPhoto(
  companyId: string,
  kind: string,
  file: File,
  userId?: string,
): Promise<string> {
  const ext = file.name.split(".").pop() || "jpg";
  // Storage RLS exige: foldername[1]=companyId, foldername[2]=auth.uid()
  // para uploads de membros (não-gestores). Gestores podem subir em qualquer
  // subpasta. Quando temos userId disponível, sempre usamos o layout
  // compatível com a policy de membros.
  const uid = userId ?? (await supabase.auth.getUser()).data.user?.id ?? "_";
  const path = `${companyId}/${uid}/${kind}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("fleet").upload(path, file, { upsert: false });
  if (error) throw error;
  return path;
}

// --- Draft persistence (sessionStorage) ----------------------------------
// O Android pode descartar a WebView enquanto o app de câmera está em foreground.
// Ao voltar, a página recarrega e todo useState reinicia. Persistimos o
// rascunho do FuelForm (incluindo arquivos como dataURL) para rehidratar.
type FuelDraft = {
  vehicleId: string;
  km: string;
  liters: string;
  pricePerLiter: string;
  purpose: "profissional" | "pessoal";
  cardId: string;
  recordedAt?: string;
  note?: string;
  pumpPhoto: { name: string; type: string; dataUrl: string } | null;
  platePhoto: { name: string; type: string; dataUrl: string } | null;
};

function fileToSerializable(file: File): Promise<FuelDraft["pumpPhoto"]> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = () => reject(r.error);
    r.onload = () =>
      resolve({ name: file.name, type: file.type, dataUrl: String(r.result) });
    r.readAsDataURL(file);
  });
}

function serializableToFile(s: FuelDraft["pumpPhoto"]): File | null {
  if (!s) return null;
  const [meta, b64] = s.dataUrl.split(",");
  const mime = /data:(.*?);base64/.exec(meta)?.[1] || s.type || "image/jpeg";
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new File([bytes], s.name, { type: mime });
}

function SignedImg({ path, className }: { path: string | null; className?: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!path) { setUrl(null); return; }
    let alive = true;
    supabase.storage.from("fleet").createSignedUrl(path, 3600).then(({ data }) => {
      if (alive) setUrl(data?.signedUrl ?? null);
    });
    return () => { alive = false; };
  }, [path]);
  if (!path) return null;
  return url ? <img src={url} alt="" className={className} /> : <div className={(className ?? "") + " bg-muted"} />;
}

function FrotaPage() {
  // IMPORTANT: keep this component hook-free above the conditional return.
  // Putting hooks after `if (...) return <Outlet />` violates the Rules of
  // Hooks and crashes when navigating between /app/frota and child routes.
  const childMatches = useChildMatches();
  if (childMatches.length > 0) return <Outlet />;
  return <FrotaIndex />;
}

function FrotaIndex() {
  const { user, currentCompanyId, isManager, effectiveRole } = useAuth();
  const qc = useQueryClient();
  const isEmployee = effectiveRole === "employee";
  const ready = !!currentCompanyId && !!user;

  const { data: vehicles = [] } = useQuery({
    queryKey: ["fleet-vehicles", currentCompanyId, effectiveRole],
    enabled: ready,
    queryFn: async () => {
      const { data, error } = await supabase.from("vehicles").select("*")
        .eq("company_id", currentCompanyId!).order("plate");
      if (error) throw error;
      return data as Vehicle[];
    },
  });

  const { data: assignments = [] } = useQuery({
    queryKey: ["fleet-assignments", currentCompanyId],
    enabled: ready,
    queryFn: async () => {
      const { data, error } = await supabase.from("vehicle_assignments").select("*")
        .eq("company_id", currentCompanyId!);
      if (error) throw error;
      return data as Assignment[];
    },
  });

  const { data: cards = [] } = useQuery({
    queryKey: ["fleet-cards", currentCompanyId],
    enabled: ready,
    queryFn: async () => {
      const { data, error } = await supabase.from("fuel_cards").select("*")
        .eq("company_id", currentCompanyId!).order("created_at", { ascending: false });
      if (error) throw error;
      return data as FuelCard[];
    },
  });

  const { data: cardVehicles = [] } = useQuery({
    queryKey: ["fleet-card-vehicles", currentCompanyId],
    enabled: ready,
    queryFn: async () => {
      const { data, error } = await supabase.from("fuel_card_vehicles").select("*")
        .eq("company_id", currentCompanyId!);
      if (error) throw error;
      return data as CardVehicle[];
    },
  });

  const { data: cardUsers = [] } = useQuery({
    queryKey: ["fleet-card-users", currentCompanyId],
    enabled: ready,
    queryFn: async () => {
      const { data, error } = await supabase.from("fuel_card_users").select("*")
        .eq("company_id", currentCompanyId!);
      if (error) throw error;
      return data as CardUser[];
    },
  });

  const [editingRecord, setEditingRecord] = useState<FuelRecord | null>(null);
  const { data: records = [] } = useQuery({
    queryKey: ["fleet-records", currentCompanyId, effectiveRole],
    enabled: ready,
    queryFn: async () => {
      let q = supabase.from("fuel_records").select("*")
        .eq("company_id", currentCompanyId!).order("recorded_at", { ascending: false }).limit(100);
      if (isEmployee) q = q.eq("driver_id", user!.id);
      const { data, error } = await q;
      if (error) throw error;
      return data as FuelRecord[];
    },
  });

  const { data: catalog = [] } = useQuery({
    queryKey: ["fleet-catalog", currentCompanyId],
    enabled: ready,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("vehicle_catalog")
        .select("id, company_id, kind, brand, model")
        .or(`company_id.is.null,company_id.eq.${currentCompanyId}`);
      if (error) throw error;
      return (data ?? []) as CatalogRow[];
    },
  });

  const brandsByKind = useMemo(() => mergeCatalog(catalog), [catalog]);

  const memberIds = useMemo(
    () => Array.from(new Set(assignments.map((a) => a.user_id).concat(records.map((r) => r.driver_id)))),
    [assignments, records],
  );
  const { data: names = {} } = useQuery({
    queryKey: ["fleet-names", memberIds.join(",")],
    enabled: memberIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("id, full_name").in("id", memberIds);
      if (error) throw error;
      return Object.fromEntries((data ?? []).map((p: any) => [p.id, p.full_name ?? "Usuário"]));
    },
  });

  const { data: companyMembers = [] } = useQuery({
    queryKey: ["fleet-members", currentCompanyId],
    enabled: ready && isManager,
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("company_active_member_options");
      if (error) throw error;
      return ((data ?? []) as { id: string; full_name: string | null; company_id: string }[])
        .filter((member) => member.company_id === currentCompanyId)
        .map((member) => ({ id: member.id, name: member.full_name ?? "Usuário" }));
    },
  });

  const myVehicles = useMemo(
    () => vehicles.filter((v) => assignments.some((a) => a.vehicle_id === v.id && a.user_id === user?.id)),
    [vehicles, assignments, user?.id],
  );
  // 15/12/2026: o funcionário escolhe o carro em que está — qualquer veículo
  // ativo da empresa (o banco só lhe mostra esses e os associados a ele).
  // Os associados aparecem primeiro.
  const driverVehicles = useMemo(() => {
    if (isManager) return vehicles;
    const mine = new Set(myVehicles.map((v) => v.id));
    return vehicles
      .filter((v) => mine.has(v.id) || v.status === "ativo")
      .sort((a, b) => Number(mine.has(b.id)) - Number(mine.has(a.id)) || a.plate.localeCompare(b.plate));
  }, [isManager, vehicles, myVehicles]);

  if (!ready) {
    return <p className="text-sm text-muted-foreground">Carregando…</p>;
  }

  return (
    <div className="space-y-6">
      <header className="flex items-center gap-3">
        <div className="grid h-10 w-10 place-items-center rounded-lg bg-primary/15 text-primary-ink">
          <Car className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <h1 className="font-display text-2xl font-semibold">Frota</h1>
          <p className="text-sm text-muted-foreground">
            {isManager ? "Veículos, motoristas vinculados e abastecimentos." : "Escolha o veículo em que está e registe o abastecimento."}
          </p>
        </div>
        {isManager && (
          <Link to="/app/frota/cartoes">
            <Button variant="outline" size="sm">
              <CreditCard className="h-4 w-4" /> Cartões combustível
            </Button>
          </Link>
        )}
      </header>

      {isManager && (
        <VehicleManager
          vehicles={vehicles}
          assignments={assignments}
          members={companyMembers}
          companyId={currentCompanyId!}
          brandsByKind={brandsByKind}
          onChange={() => {
            qc.invalidateQueries({ queryKey: ["fleet-vehicles"] });
            qc.invalidateQueries({ queryKey: ["fleet-assignments"] });
            qc.invalidateQueries({ queryKey: ["fleet-catalog"] });
          }}
        />
      )}

      {!isManager && myVehicles.length > 0 && (
        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="mb-3 font-semibold">Meus veículos</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {myVehicles.map((v) => <VehicleCard key={v.id} v={v} />)}
          </ul>
        </section>
      )}

      {!isManager && driverVehicles.length === 0 && (
        <section className="rounded-2xl border border-border bg-card p-5">
          <p className="text-sm text-muted-foreground">Ainda não há veículos ativos registados na empresa.</p>
        </section>
      )}

      {(isManager || driverVehicles.length > 0) && (
        <FuelForm
          companyId={currentCompanyId!}
          driverId={user!.id}
          isManager={isManager}
          vehicles={driverVehicles}
          cards={cards}
          cardVehicles={cardVehicles}
          cardUsers={cardUsers}
          onSaved={() => {
            qc.invalidateQueries({ queryKey: ["fleet-records"] });
            qc.invalidateQueries({ queryKey: ["fleet-vehicles"] });
          }}
        />
      )}

      {editingRecord && isManager && (
        <FuelRecordEditDialog
          record={editingRecord}
          vehicles={vehicles}
          companyId={currentCompanyId!}
          onClose={() => setEditingRecord(null)}
          onSaved={() => {
            setEditingRecord(null);
            qc.invalidateQueries({ queryKey: ["fleet-records"] });
          }}
        />
      )}

      <section className="rounded-2xl border border-border bg-card p-5">
        <h2 className="mb-3 flex items-center gap-2 font-semibold"><History className="h-4 w-4" /> Histórico</h2>
        {records.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum abastecimento registrado.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3">Data</th>
                  <th className="py-2 pr-3">Veículo</th>
                  <th className="py-2 pr-3">Motorista</th>
                  <th className="py-2 pr-3">KM</th>
                  <th className="py-2 pr-3">Litros</th>
                  <th className="py-2 pr-3">€/L</th>
                  <th className="py-2 pr-3">Total</th>
                  <th className="py-2 pr-3">Finalidade</th>
                  <th className="py-2 pr-3">Recibo</th>
                  <th className="py-2 pr-3">Observação</th>
                  {isManager && <th className="py-2 pr-3"><span className="sr-only">Ações</span></th>}
                </tr>
              </thead>
              <tbody>
                {records.map((r) => {
                  const v = vehicles.find((x) => x.id === r.vehicle_id);
                  return (
                    <tr key={r.id} className="border-t border-border">
                      <td className="py-2 pr-3">{new Date(r.recorded_at).toLocaleString()}</td>
                      <td className="py-2 pr-3">{v?.plate ?? "—"}</td>
                      <td className="py-2 pr-3">{names[r.driver_id] ?? "—"}</td>
                      <td className="py-2 pr-3">{r.km}</td>
                      <td className="py-2 pr-3">{Number(r.liters).toFixed(2)}</td>
                      <td className="py-2 pr-3">{r.price_per_liter ? Number(r.price_per_liter).toFixed(3) : "—"}</td>
                      <td className="py-2 pr-3">{Number(r.amount).toFixed(2)}</td>
                      <td className="py-2 pr-3 capitalize">{r.purpose}</td>
                      <td className="py-2 pr-3"><SignedImg path={r.pump_photo_path} className="h-10 w-10 rounded object-cover" /></td>
                      <td className="max-w-[14rem] py-2 pr-3 text-xs text-muted-foreground">
                        <span className="line-clamp-2 break-words" title={r.note ?? undefined}>{r.note || "—"}</span>
                      </td>
                      {isManager && (
                        <td className="py-2 pr-3">
                          <Button size="icon" variant="ghost" className="h-9 w-9" aria-label="Editar abastecimento" onClick={() => setEditingRecord(r)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function VehicleCard({ v }: { v: Vehicle }) {
  return (
    <div className="rounded-xl border border-border p-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="font-display text-lg font-semibold">{v.plate}</div>
          <div className="text-sm text-muted-foreground">
            {[v.brand, v.model, v.year].filter(Boolean).join(" • ")}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            {v.current_km.toLocaleString()} km • {v.fuel_type} • {VEHICLE_KIND_LABELS[v.kind] ?? v.kind} • {v.status}
          </div>
        </div>
      </div>
    </div>
  );
}

function VehicleManager({
  vehicles, assignments, members, companyId, brandsByKind, onChange,
}: {
  vehicles: Vehicle[]; assignments: Assignment[];
  members: { id: string; name: string }[]; companyId: string;
  brandsByKind: Record<string, Record<string, string[]>>;
  onChange: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [plate, setPlate] = useState("");
  const [kind, setKind] = useState<string>("carro");
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [year, setYear] = useState<string>("");
  const [km, setKm] = useState<string>("0");
  const [fuelTypeV, setFuelTypeV] = useState("flex");

  const brandsForKind = brandsByKind[kind] ?? {};

  const localDraft = useLocalFormDraft(
    { plate, kind, brand, model, year, km, fuelTypeV },
    { plate: "", kind: "carro", brand: "", model: "", year: "", km: "0", fuelTypeV: "flex" },
    open, (d) => { setPlate(d.plate); setKind(d.kind); setBrand(d.brand); setModel(d.model);
      setYear(d.year); setKm(d.km); setFuelTypeV(d.fuelTypeV); }, () => setOpen(true));

  const create = useMutation({
    mutationFn: async () => {
      if (!plate.trim()) throw new Error("Matrícula obrigatória");
      const { error } = await supabase.from("vehicles").insert({
        company_id: companyId,
        plate: plate.trim().toUpperCase(),
        brand: brand || null, model: model || null,
        year: year ? Number(year) : null,
        current_km: Number(km) || 0,
        fuel_type: fuelTypeV as any, kind: kind as any,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      localDraft.clear();
      toast.success("Veículo cadastrado");
      setOpen(false);
      setPlate(""); setBrand(""); setModel(""); setYear(""); setKm("0");
      onChange();
    },
    onError: (e: any) => toast.error(e.message ?? "Falha"),
  });

  const assign = useMutation({
    mutationFn: async ({ vehicleId, userId }: { vehicleId: string; userId: string }) => {
      const { error } = await supabase.from("vehicle_assignments").insert({
        company_id: companyId, vehicle_id: vehicleId, user_id: userId,
      });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Vinculado"); onChange(); },
    onError: (e: any) => toast.error(e.message ?? "Falha"),
  });

  const unassign = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("vehicle_assignments").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Desvinculado"); onChange(); },
    onError: (e: any) => toast.error(e.message ?? "Falha"),
  });

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-semibold">Veículos ({vehicles.length})</h2>
        <Button size="sm" onClick={() => { localDraft.resume(); setOpen((o) => !o); }}>
          <Plus className="h-4 w-4" /> {open ? "Fechar" : "Novo veículo"}
        </Button>
      </div>

      {open && (
        <div className="mb-4 grid gap-3 rounded-lg border border-border bg-background p-3 md:grid-cols-3">
          <div className="md:col-span-3">{localDraft.notice}</div>
          <div>
            <Label>Matrícula / Placa</Label>
            <Input value={plate} onChange={(e) => setPlate(e.target.value)} placeholder="AA-00-AA" />
          </div>
          <div>
            <Label>Tipo</Label>
            <select className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
              value={kind} onChange={(e) => { setKind(e.target.value); setBrand(""); setModel(""); }}>
              {VEHICLE_KINDS.map((x) => <option key={x} value={x}>{VEHICLE_KIND_LABELS[x]}</option>)}
            </select>
          </div>
          <div>
            <Label>Combustível</Label>
            <select className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
              value={fuelTypeV} onChange={(e) => setFuelTypeV(e.target.value)}>
              {["gasolina","diesel","etanol","flex","gnv","eletrico","hibrido"].map((x) =>
                <option key={x} value={x}>{x}</option>)}
            </select>
          </div>
          <BrandModelPicker
            companyId={companyId}
            kind={kind}
            brandsForKind={brandsForKind}
            brand={brand}
            model={model}
            onBrandChange={(b) => { setBrand(b); setModel(""); }}
            onModelChange={setModel}
            onCatalogChanged={onChange}
          />
          <div><Label>Ano</Label><Input type="number" value={year} onChange={(e) => setYear(e.target.value)} /></div>
          <div><Label>KM atual</Label><Input type="number" value={km} onChange={(e) => setKm(e.target.value)} /></div>
          <div className="md:col-span-3 flex justify-end">
            <Button onClick={() => create.mutate()} disabled={create.isPending}>Cadastrar veículo</Button>
          </div>
        </div>
      )}

      {vehicles.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum veículo cadastrado.</p>
      ) : (
        <ul className="space-y-3">
          {vehicles.map((v) => {
            const linked = assignments.filter((a) => a.vehicle_id === v.id);
            const available = members.filter((m) => !linked.some((l) => l.user_id === m.id));
            return (
              <VehicleRow
                key={v.id}
                v={v}
                linked={linked}
                available={available}
                members={members}
                companyId={companyId}
                brandsByKind={brandsByKind}
                onAssign={(uid) => assign.mutate({ vehicleId: v.id, userId: uid })}
                onUnassign={(id) => unassign.mutate(id)}
                onChanged={onChange}
              />
            );
          })}
        </ul>
      )}
    </section>
  );
}

function VehicleRow({
  v, linked, available, members, companyId, brandsByKind, onAssign, onUnassign, onChanged,
}: {
  v: Vehicle;
  linked: Assignment[];
  available: { id: string; name: string }[];
  members: { id: string; name: string }[];
  companyId: string;
  brandsByKind: Record<string, Record<string, string[]>>;
  onAssign: (userId: string) => void;
  onUnassign: (assignmentId: string) => void;
  onChanged: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [plate, setPlate] = useState(v.plate);
  const [kind, setKind] = useState(v.kind);
  const [brand, setBrand] = useState(v.brand ?? "");
  const [model, setModel] = useState(v.model ?? "");
  const [year, setYear] = useState(v.year != null ? String(v.year) : "");
  const [km, setKm] = useState(String(v.current_km ?? 0));
  const [fuelTypeV, setFuelTypeV] = useState(v.fuel_type);
  const [status, setStatus] = useState(v.status);

  const brandsForKind = brandsByKind[kind] ?? {};

  const localDraft = useLocalFormDraft(
    { plate, kind, brand, model, year, km, fuelTypeV, status },
    { plate: v.plate, kind: v.kind, brand: v.brand ?? "", model: v.model ?? "",
      year: v.year != null ? String(v.year) : "", km: String(v.current_km ?? 0),
      fuelTypeV: v.fuel_type, status: v.status }, editing,
    (d) => { setPlate(d.plate); setKind(d.kind); setBrand(d.brand); setModel(d.model);
      setYear(d.year); setKm(d.km); setFuelTypeV(d.fuelTypeV); setStatus(d.status ?? v.status); },
    () => {}, v.id, v.updated_at);

  const resetForm = () => {
    setPlate(v.plate); setKind(v.kind); setBrand(v.brand ?? "");
    setModel(v.model ?? ""); setYear(v.year != null ? String(v.year) : "");
    setKm(String(v.current_km ?? 0)); setFuelTypeV(v.fuel_type); setStatus(v.status);
  };

  const save = useMutation({
    mutationFn: async () => {
      if (!plate.trim()) throw new Error("Matrícula obrigatória");
      const { error } = await supabase.from("vehicles").update({
        plate: plate.trim().toUpperCase(),
        brand: brand || null, model: model || null,
        year: year ? Number(year) : null,
        current_km: Number(km) || 0,
        fuel_type: fuelTypeV as any, kind: kind as any,
        status: status as any,
      }).eq("id", v.id);
      if (error) throw error;
    },
    onSuccess: () => { localDraft.clear(); toast.success("Veículo atualizado"); setEditing(false); onChanged(); },
    onError: (e: any) => toast.error(e.message ?? "Falha"),
  });

  const toggleStatus = useMutation({
    mutationFn: async () => {
      const next = v.status === "ativo" ? "inativo" : "ativo";
      const { error } = await supabase.from("vehicles").update({ status: next as any }).eq("id", v.id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Status atualizado"); onChanged(); },
    onError: (e: any) => toast.error(e.message ?? "Falha"),
  });

  const remove = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("vehicles").delete().eq("id", v.id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Veículo excluído"); onChanged(); },
    onError: (e: any) => toast.error(e.message ?? "Falha"),
  });

  return (
    <li className="rounded-lg border border-border p-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-[200px]">
          <div className="font-display text-lg font-semibold">{v.plate}</div>
          <div className="text-sm text-muted-foreground">
            {[v.brand, v.model, v.year].filter(Boolean).join(" • ") || "—"}
          </div>
          <div className="text-xs text-muted-foreground">
            {v.current_km.toLocaleString()} km • {v.fuel_type} • {VEHICLE_KIND_LABELS[v.kind] ?? v.kind} •{" "}
            <span className={v.status === "ativo" ? "text-success" : ""}>{v.status}</span>
          </div>
        </div>
        <div className="min-w-[240px] flex-1">
          <Label className="text-xs">Vincular motoristas (opcional)</Label>
          <select
            className="flex h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm"
            value=""
            onChange={(e) => { if (e.target.value) onAssign(e.target.value); }}
          >
            <option value="">{available.length === 0 ? "Todos já vinculados" : "Adicionar motorista…"}</option>
            {available.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
          {linked.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {linked.map((l) => {
                const member = members.find((m) => m.id === l.user_id);
                return (
                  <span key={l.id} className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs">
                    {member?.name ?? "Usuário"}
                    <button className="text-destructive" onClick={() => onUnassign(l.id)} aria-label="Remover">
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                );
              })}
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => { if (editing) { localDraft.clear(); resetForm(); } else { localDraft.resume(); if (!localDraft.notice) resetForm(); } setEditing((o) => !o); }}>
            <Pencil className="h-4 w-4" /> {editing ? "Cancelar" : "Editar"}
          </Button>
          <Button size="sm" variant="outline" onClick={() => toggleStatus.mutate()} disabled={toggleStatus.isPending}>
            <Power className="h-4 w-4" /> {v.status === "ativo" ? "Desativar" : "Ativar"}
          </Button>
          <Button size="sm" variant="ghost" className="text-destructive"
            onClick={() => { if (confirm(`Excluir veículo ${v.plate}?`)) remove.mutate(); }}
            disabled={remove.isPending}>
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {editing && (
        <div className="mt-3 grid gap-3 rounded-lg border border-border bg-background p-3 md:grid-cols-3">
          <div className="md:col-span-3">{localDraft.notice}</div>
          <div>
            <Label>Matrícula / Placa</Label>
            <Input value={plate} onChange={(e) => setPlate(e.target.value)} />
          </div>
          <div>
            <Label>Tipo</Label>
            <select className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
              value={kind} onChange={(e) => { setKind(e.target.value); setBrand(""); setModel(""); }}>
              {VEHICLE_KINDS.map((x) => <option key={x} value={x}>{VEHICLE_KIND_LABELS[x]}</option>)}
            </select>
          </div>
          <div>
            <Label>Combustível</Label>
            <select className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
              value={fuelTypeV} onChange={(e) => setFuelTypeV(e.target.value)}>
              {["gasolina","diesel","etanol","flex","gnv","eletrico","hibrido"].map((x) =>
                <option key={x} value={x}>{x}</option>)}
            </select>
          </div>
          <BrandModelPicker
            companyId={companyId}
            kind={kind}
            brandsForKind={brandsForKind}
            brand={brand}
            model={model}
            onBrandChange={(b) => { setBrand(b); setModel(""); }}
            onModelChange={setModel}
            onCatalogChanged={onChanged}
          />
          <div><Label>Ano</Label><Input type="number" value={year} onChange={(e) => setYear(e.target.value)} /></div>
          <div><Label>KM atual</Label><Input type="number" value={km} onChange={(e) => setKm(e.target.value)} /></div>
          <div>
            <Label>Status</Label>
            <select className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
              value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="ativo">ativo</option>
              <option value="inativo">inativo</option>
              <option value="manutencao">manutencao</option>
            </select>
          </div>
          <div className="md:col-span-3 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => { localDraft.clear(); resetForm(); setEditing(false); }}>Cancelar</Button>
            <Button onClick={() => save.mutate()} disabled={save.isPending}>Salvar alterações</Button>
          </div>
        </div>
      )}
    </li>
  );
}

function FuelForm({
  companyId, driverId, isManager, vehicles, cards, cardVehicles, cardUsers, onSaved,
}: {
  companyId: string; driverId: string; isManager: boolean;
  vehicles: Vehicle[]; cards: FuelCard[];
  cardVehicles: CardVehicle[]; cardUsers: CardUser[];
  onSaved: () => void;
}) {
  const draftKey = `fuel-draft:${companyId}:${driverId}`;
  // Hidratação síncrona no mount (antes do primeiro render) para evitar
  // flicker e para que campos já apareçam preenchidos quando a WebView
  // for recriada após retorno da câmera.
  const initial = useMemo<Partial<FuelDraft>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const raw = sessionStorage.getItem(draftKey);
      return raw ? (JSON.parse(raw) as FuelDraft) : {};
    } catch {
      return {};
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [vehicleId, setVehicleId] = useState<string>(initial.vehicleId ?? "");
  const [km, setKm] = useState<string>(initial.km ?? "");
  const [liters, setLiters] = useState<string>(initial.liters ?? "");
  const [pricePerLiter, setPricePerLiter] = useState<string>(initial.pricePerLiter ?? "");
  const [purpose, setPurpose] = useState<"profissional" | "pessoal">(
    initial.purpose ?? "profissional",
  );
  const [pumpPhoto, setPumpPhoto] = useState<File | null>(
    serializableToFile(initial.pumpPhoto ?? null),
  );
  const [platePhoto, setPlatePhoto] = useState<File | null>(
    serializableToFile(initial.platePhoto ?? null),
  );
  const [cardId, setCardId] = useState<string>(initial.cardId ?? "");
  // 20/12/2026: data do abastecimento (por defeito agora) e observação.
  const tz = useCompanyTimeZone();
  const [recordedAt, setRecordedAt] = useState<string>(
    initial.recordedAt ?? toLocalInput(new Date().toISOString(), tz),
  );
  const [note, setNote] = useState<string>(initial.note ?? "");

  // Persistência dos campos texto/seleção (debounced via microtask).
  useEffect(() => {
    try {
      const prev: Partial<FuelDraft> = JSON.parse(
        sessionStorage.getItem(draftKey) ?? "{}",
      );
      const next: Partial<FuelDraft> = {
        ...prev,
        vehicleId,
        km,
        liters,
        pricePerLiter,
        purpose,
        cardId,
        recordedAt,
        note,
      };
      sessionStorage.setItem(draftKey, JSON.stringify(next));
    } catch {
      /* quota / private mode */
    }
  }, [draftKey, vehicleId, km, liters, pricePerLiter, purpose, cardId, recordedAt, note]);

  // Persistência assíncrona dos arquivos (encode dataURL).
  useEffect(() => {
    (async () => {
      try {
        const prev: Partial<FuelDraft> = JSON.parse(
          sessionStorage.getItem(draftKey) ?? "{}",
        );
        prev.pumpPhoto = pumpPhoto ? await fileToSerializable(pumpPhoto) : null;
        sessionStorage.setItem(draftKey, JSON.stringify(prev));
      } catch {
        /* ignore */
      }
    })();
  }, [draftKey, pumpPhoto]);

  useEffect(() => {
    (async () => {
      try {
        const prev: Partial<FuelDraft> = JSON.parse(
          sessionStorage.getItem(draftKey) ?? "{}",
        );
        prev.platePhoto = platePhoto ? await fileToSerializable(platePhoto) : null;
        sessionStorage.setItem(draftKey, JSON.stringify(prev));
      } catch {
        /* ignore */
      }
    })();
  }, [draftKey, platePhoto]);

  const selectedVehicle = vehicles.find((v) => v.id === vehicleId) || null;
  const total = useMemo(() => {
    const l = Number(liters), p = Number(pricePerLiter);
    return l > 0 && p > 0 ? l * p : 0;
  }, [liters, pricePerLiter]);

  // Cartões disponíveis = autorizados para o motorista E para o veículo selecionado, e ativos.
  const availableCards = useMemo(() => {
    if (!vehicleId) return [] as FuelCard[];
    return cards.filter((c) => {
      if (c.status !== "ativo") return false;
      const vehicleOk = cardVehicles.some((cv) => cv.card_id === c.id && cv.vehicle_id === vehicleId);
      const userOk = isManager || cardUsers.some((cu) => cu.card_id === c.id && cu.user_id === driverId);
      return vehicleOk && userOk;
    });
  }, [cards, cardVehicles, cardUsers, vehicleId, driverId, isManager]);

  useEffect(() => {
    if (cardId && !availableCards.some((c) => c.id === cardId)) setCardId("");
  }, [availableCards, cardId]);

  const selectedCard = availableCards.find((c) => c.id === cardId) || null;
  const needPlatePhoto = !!selectedVehicle && !selectedVehicle.plate_photo_path;

  const submit = useMutation({
    mutationFn: async () => {
      if (!vehicleId) throw new Error("Selecione um veículo");
      const recordedAtIso = fromLocalInput(recordedAt, tz);
      const problem = fuelInputProblem({ recordedAtIso, km, liters, pricePerLiter, note });
      if (problem) throw new Error(problem);
      if (!pumpPhoto) throw new Error("Foto do recibo é obrigatória");
      if (needPlatePhoto && !platePhoto) throw new Error("Foto da matrícula obrigatória (primeira vez)");

      let plate_photo_path: string | null = selectedVehicle?.plate_photo_path ?? null;
      if (needPlatePhoto && platePhoto) {
        plate_photo_path = await uploadFleetPhoto(companyId, "plate", platePhoto, driverId);
        await supabase.from("vehicles").update({ plate_photo_path }).eq("id", vehicleId);
      }
      const pump_photo_path = await uploadFleetPhoto(companyId, "pump", pumpPhoto, driverId);
      const amount = Number(liters) * Number(pricePerLiter);

      const { error: insErr } = await supabase.from("fuel_records").insert({
        company_id: companyId,
        vehicle_id: vehicleId,
        driver_id: driverId,
        card_id: cardId || null,
        km: Number(km),
        liters: Number(liters),
        price_per_liter: Number(pricePerLiter),
        amount,
        purpose,
        pump_photo_path,
        plate_photo_path,
        recorded_at: recordedAtIso!,
        note: note.trim() || null,
      });
      if (insErr) throw insErr;

      await supabase.from("vehicles").update({ current_km: Number(km) }).eq("id", vehicleId);
    },
    onSuccess: () => {
      toast.success("Abastecimento registrado");
      setKm(""); setLiters(""); setPricePerLiter(""); setPumpPhoto(null); setPlatePhoto(null);
      setNote(""); setRecordedAt(toLocalInput(new Date().toISOString(), tz));
      try { sessionStorage.removeItem(draftKey); } catch { /* ignore */ }
      onSaved();
    },
    onError: (e: any) => toast.error(e.message ?? "Falha"),
  });

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="mb-3 flex items-center gap-2 font-semibold"><Fuel className="h-4 w-4" /> Registrar abastecimento</h2>
      {vehicles.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum veículo disponível.</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-3">
          <div className="md:col-span-3">
            <Label>Veículo</Label>
            <VehiclePicker vehicles={vehicles} value={vehicleId} onChange={setVehicleId} />
          </div>
          <div>
            <Label htmlFor="fuel-recorded-at">Data do abastecimento</Label>
            <Input
              id="fuel-recorded-at"
              type="datetime-local"
              value={recordedAt}
              max={toLocalInput(new Date().toISOString(), tz)}
              onChange={(e) => setRecordedAt(e.target.value)}
            />
          </div>
          <div><Label>KM atual</Label><Input type="number" value={km} onChange={(e) => setKm(e.target.value)} /></div>
          <div>
            <Label>Finalidade</Label>
            <select className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
              value={purpose} onChange={(e) => setPurpose(e.target.value as any)}>
              <option value="profissional">profissional</option>
              <option value="pessoal">pessoal</option>
            </select>
          </div>
          <div><Label>Litros</Label><Input type="number" step="0.01" value={liters} onChange={(e) => setLiters(e.target.value)} /></div>
          <div><Label>Valor por litro (€)</Label><Input type="number" step="0.001" value={pricePerLiter} onChange={(e) => setPricePerLiter(e.target.value)} /></div>
          <div>
            <Label>Total calculado</Label>
            <Input value={total ? total.toFixed(2) : ""} readOnly disabled />
          </div>
          <div>
            <Label>Foto do recibo</Label>
            <PhotoPicker value={pumpPhoto} onChange={setPumpPhoto} />
          </div>
          {needPlatePhoto && (
            <div>
              <Label>Foto da matrícula (1ª vez)</Label>
              <PhotoPicker value={platePhoto} onChange={setPlatePhoto} />
            </div>
          )}
          {!needPlatePhoto && selectedVehicle?.plate_photo_path && (
            <div>
              <Label>Matrícula registrada</Label>
              <SignedImg path={selectedVehicle.plate_photo_path} className="h-9 w-24 rounded object-cover" />
            </div>
          )}

          <div className="md:col-span-3 rounded-lg border border-border bg-background p-3">
            <div className="mb-2 flex items-center gap-2 text-sm font-medium">
              <CreditCard className="h-4 w-4" /> Cartão combustível
            </div>
            {!vehicleId ? (
              <p className="text-xs text-muted-foreground">Selecione um veículo para listar os cartões autorizados.</p>
            ) : availableCards.length === 0 ? (
              <p className="text-xs text-muted-foreground">Nenhum cartão autorizado para este veículo/motorista.</p>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <Label>Cartão</Label>
                  <select className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
                    value={cardId} onChange={(e) => setCardId(e.target.value)}>
                    <option value="">Sem cartão</option>
                    {availableCards.map((c) => (
                      <option key={c.id} value={c.id}>{c.label ? `${c.label} — ` : ""}{c.number}</option>
                    ))}
                  </select>
                </div>
                {selectedCard && (
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <SignedImg path={selectedCard.photo_path} className="h-12 w-20 rounded object-cover" />
                    <div>
                      <div className="font-medium text-foreground">{selectedCard.number}</div>
                      {selectedCard.label && <div>{selectedCard.label}</div>}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="md:col-span-3">
            <Label htmlFor="fuel-note">Observação (opcional)</Label>
            <Textarea
              id="fuel-note"
              rows={2}
              maxLength={FUEL_NOTE_MAX}
              placeholder="Ex.: abastecido no posto da A1, recibo em nome da empresa…"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <div className="md:col-span-3 flex justify-end">
            <Button onClick={() => submit.mutate()} disabled={submit.isPending}>
              <Fuel className="h-4 w-4" /> Registrar abastecimento
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}

function BrandModelPicker({
  companyId, kind, brandsForKind, brand, model,
  onBrandChange, onModelChange, onCatalogChanged,
}: {
  companyId: string;
  kind: string;
  brandsForKind: Record<string, string[]>;
  brand: string;
  model: string;
  onBrandChange: (b: string) => void;
  onModelChange: (m: string) => void;
  onCatalogChanged: () => void;
}) {
  const [newBrand, setNewBrand] = useState("");
  const [newModel, setNewModel] = useState("");
  const [addingBrand, setAddingBrand] = useState(false);
  const [addingModel, setAddingModel] = useState(false);

  const modelsForBrand = brand ? brandsForKind[brand] ?? [] : [];

  const addBrand = useMutation({
    mutationFn: async () => {
      const b = newBrand.trim();
      if (!b) throw new Error("Informe a marca");
      const { error } = await supabase.from("vehicle_catalog").insert({
        company_id: companyId, kind: kind as any, brand: b, model: null,
      });
      if (error && !String(error.message).includes("duplicate")) throw error;
    },
    onSuccess: () => {
      const b = newBrand.trim();
      toast.success("Marca adicionada");
      onBrandChange(b);
      setNewBrand(""); setAddingBrand(false);
      onCatalogChanged();
    },
    onError: (e: any) => toast.error(e.message ?? "Falha"),
  });

  const addModel = useMutation({
    mutationFn: async () => {
      const m = newModel.trim();
      if (!brand) throw new Error("Selecione a marca antes");
      if (!m) throw new Error("Informe o modelo");
      const { error } = await supabase.from("vehicle_catalog").insert({
        company_id: companyId, kind: kind as any, brand, model: m,
      });
      if (error && !String(error.message).includes("duplicate")) throw error;
    },
    onSuccess: () => {
      const m = newModel.trim();
      toast.success("Modelo adicionado");
      onModelChange(m);
      setNewModel(""); setAddingModel(false);
      onCatalogChanged();
    },
    onError: (e: any) => toast.error(e.message ?? "Falha"),
  });

  const brandOptions = Object.keys(brandsForKind).sort((a, b) => a.localeCompare(b));

  return (
    <>
      <div>
        <Label>Marca</Label>
        {addingBrand ? (
          <div className="flex gap-2">
            <Input value={newBrand} onChange={(e) => setNewBrand(e.target.value)} placeholder="Nova marca" autoFocus />
            <Button size="sm" onClick={() => addBrand.mutate()} disabled={addBrand.isPending}>Salvar</Button>
            <Button size="sm" variant="ghost" onClick={() => { setAddingBrand(false); setNewBrand(""); }}>×</Button>
          </div>
        ) : (
          <select className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
            value={brand}
            onChange={(e) => {
              if (e.target.value === OTHER_SENTINEL) { setAddingBrand(true); return; }
              onBrandChange(e.target.value);
            }}>
            <option value="">Selecionar…</option>
            {brandOptions.map((b) => <option key={b} value={b}>{b}</option>)}
            {brand && !brandsForKind[brand] && <option value={brand}>{brand}</option>}
            <option value={OTHER_SENTINEL}>+ Outra marca…</option>
          </select>
        )}
      </div>
      <div>
        <Label>Modelo</Label>
        {addingModel ? (
          <div className="flex gap-2">
            <Input value={newModel} onChange={(e) => setNewModel(e.target.value)} placeholder="Novo modelo" autoFocus />
            <Button size="sm" onClick={() => addModel.mutate()} disabled={addModel.isPending}>Salvar</Button>
            <Button size="sm" variant="ghost" onClick={() => { setAddingModel(false); setNewModel(""); }}>×</Button>
          </div>
        ) : (
          <select className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
            value={model}
            disabled={!brand}
            onChange={(e) => {
              if (e.target.value === OTHER_SENTINEL) { setAddingModel(true); return; }
              onModelChange(e.target.value);
            }}>
            <option value="">{brand ? "Selecionar…" : "Escolha marca antes"}</option>
            {modelsForBrand.map((m) => <option key={m} value={m}>{m}</option>)}
            {model && !modelsForBrand.includes(model) && <option value={model}>{model}</option>}
            {brand && <option value={OTHER_SENTINEL}>+ Outro modelo…</option>}
          </select>
        )}
      </div>
    </>
  );
}


/**
 * 17/12/2026: escolha do veículo com pesquisa (matrícula, marca, modelo).
 * No telemóvel a lista é tocável e tem rolagem própria.
 */
function VehiclePicker({
  vehicles,
  value,
  onChange,
}: {
  vehicles: Vehicle[];
  value: string;
  onChange: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(!value);
  const selected = vehicles.find((v) => v.id === value) ?? null;
  const results = useMemo(() => searchVehicles(vehicles, query), [vehicles, query]);
  const label = (v: Vehicle) => [v.brand, v.model].filter(Boolean).join(" ");

  if (selected && !open) {
    return (
      <div className="mt-1 flex items-center justify-between gap-2 rounded-md border border-input px-3 py-2">
        <div className="min-w-0">
          <div className="font-medium">{selected.plate}</div>
          <div className="truncate text-xs text-muted-foreground">{label(selected) || "—"}</div>
        </div>
        <Button type="button" variant="outline" size="sm" className="h-10 shrink-0" onClick={() => { setQuery(""); setOpen(true); }}>
          Trocar
        </Button>
      </div>
    );
  }

  return (
    <div className="mt-1 space-y-2">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          inputMode="search"
          autoComplete="off"
          className="h-11 pl-9"
          placeholder="Pesquisar matrícula, marca ou modelo"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Pesquisar veículo"
          data-testid="fleet-vehicle-search"
        />
      </div>
      {results.length === 0 ? (
        <p className="rounded-md border border-dashed border-border p-3 text-center text-sm text-muted-foreground">
          Nenhum veículo encontrado para "{query}".
        </p>
      ) : (
        <ul className="max-h-64 divide-y divide-border overflow-y-auto overscroll-contain rounded-md border border-border" role="listbox">
          {results.map((v) => (
            <li key={v.id}>
              <button
                type="button"
                role="option"
                aria-selected={v.id === value}
                className="flex min-h-12 w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-muted/60"
                onClick={() => { onChange(v.id); setOpen(false); }}
              >
                <span className="min-w-0">
                  <span className="block font-medium">{v.plate}</span>
                  <span className="block truncate text-xs text-muted-foreground">{label(v) || "—"}</span>
                </span>
                {v.id === value && <Check className="h-4 w-4 shrink-0 text-primary-ink" />}
              </button>
            </li>
          ))}
        </ul>
      )}
      {selected && (
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
          Manter {selected.plate}
        </Button>
      )}
    </div>
  );
}

/**
 * 20/12/2026: o gestor corrige um abastecimento do histórico — data, KM,
 * litros, €/litro (total recalculado), finalidade, observação e, se quiser,
 * troca a foto do recibo. A permissão está no banco (RLS: só gestores da
 * empresa podem alterar abastecimentos).
 */
function FuelRecordEditDialog({
  record, vehicles, companyId, onClose, onSaved,
}: {
  record: FuelRecord;
  vehicles: Vehicle[];
  companyId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const tz = useCompanyTimeZone();
  const [recordedAt, setRecordedAt] = useState(toLocalInput(record.recorded_at, tz));
  const [km, setKm] = useState(String(record.km));
  const [liters, setLiters] = useState(String(record.liters));
  const [pricePerLiter, setPricePerLiter] = useState(
    record.price_per_liter != null ? String(record.price_per_liter) : "",
  );
  const [purpose, setPurpose] = useState<"profissional" | "pessoal">(record.purpose);
  const [note, setNote] = useState(record.note ?? "");
  const [receipt, setReceipt] = useState<File | null>(null);
  const plate = vehicles.find((v) => v.id === record.vehicle_id)?.plate ?? "—";
  const total = fuelAmount(liters, pricePerLiter);

  const save = useMutation({
    mutationFn: async () => {
      const recordedAtIso = fromLocalInput(recordedAt, tz);
      const problem = fuelInputProblem({ recordedAtIso, km, liters, pricePerLiter, note });
      if (problem) throw new Error(problem);
      const pump_photo_path = receipt
        ? await uploadFleetPhoto(companyId, "pump", receipt, record.driver_id)
        : record.pump_photo_path;
      const { data, error } = await supabase
        .from("fuel_records")
        .update({
          recorded_at: recordedAtIso!,
          km: Number(km),
          liters: Number(liters),
          price_per_liter: Number(pricePerLiter),
          amount: total,
          purpose,
          note: note.trim() || null,
          pump_photo_path,
        })
        .eq("id", record.id)
        .eq("company_id", companyId)
        .select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("Sem permissão para editar este abastecimento.");
    },
    onSuccess: () => {
      toast.success("Abastecimento atualizado");
      onSaved();
    },
    onError: (e: any) => toast.error(e.message ?? "Falha ao guardar"),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && !save.isPending && onClose()}>
      <DialogContent size="lg">
        <ModalHeader icon={Fuel} title="Editar abastecimento" description={`Veículo ${plate}`} />
        <ModalBody>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label htmlFor="edit-fuel-date">Data do abastecimento</Label>
              <Input id="edit-fuel-date" type="datetime-local" value={recordedAt} onChange={(e) => setRecordedAt(e.target.value)} />
            </div>
            <div><Label>KM</Label><Input type="number" value={km} onChange={(e) => setKm(e.target.value)} /></div>
            <div>
              <Label>Finalidade</Label>
              <select className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
                value={purpose} onChange={(e) => setPurpose(e.target.value as "profissional" | "pessoal")}>
                <option value="profissional">profissional</option>
                <option value="pessoal">pessoal</option>
              </select>
            </div>
            <div><Label>Litros</Label><Input type="number" step="0.01" value={liters} onChange={(e) => setLiters(e.target.value)} /></div>
            <div><Label>Valor por litro (€)</Label><Input type="number" step="0.001" value={pricePerLiter} onChange={(e) => setPricePerLiter(e.target.value)} /></div>
            <div className="sm:col-span-2">
              <Label>Total calculado</Label>
              <Input value={total ? total.toFixed(2) : ""} readOnly disabled className="tabular-nums" />
            </div>
            <div className="sm:col-span-2">
              <Label>Foto do recibo</Label>
              <div className="flex items-center gap-3">
                <SignedImg path={record.pump_photo_path} className="h-14 w-14 rounded object-cover" />
                <div className="flex-1"><PhotoPicker value={receipt} onChange={setReceipt} /></div>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">Escolha uma foto só se quiser substituir a atual.</p>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="edit-fuel-note">Observação</Label>
              <Textarea id="edit-fuel-note" rows={3} maxLength={FUEL_NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
          </div>
        </ModalBody>
        <ModalFooter>
          <Button variant="outline" onClick={onClose} disabled={save.isPending}>Cancelar</Button>
          <Button onClick={() => save.mutate()} disabled={save.isPending}>
            {save.isPending ? "A guardar…" : "Guardar"}
          </Button>
        </ModalFooter>
      </DialogContent>
    </Dialog>
  );
}
