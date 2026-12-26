import { createServerSupabase } from '@/lib/supabase/server';
import { requireAdmin } from '@/modules/auth/session';

export default async function SettingsPage() {
  await requireAdmin();
  const supabase = await createServerSupabase();
  const { data: settings } = await supabase
    .from('business_settings')
    .select('*')
    .eq('id', 1)
    .single();

  return (
    <div className="space-y-4 max-w-2xl">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Configuración general</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Parámetros corporativos, horarios comerciales y plantillas de documentos
        </p>
      </div>

      <div className="bg-card border border-border rounded-xl p-4 space-y-3 text-sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <div className="text-xs text-muted-foreground">Empresa</div>
            <div className="font-medium">{settings?.company_name ?? 'Cyberlink'}</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Prefijo de presupuestos</div>
            <div className="font-mono font-medium">{settings?.quote_prefix ?? 'PRES-'}</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Validez por defecto</div>
            <div className="font-medium">{settings?.default_quote_validity_days ?? 7} días</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Seguimiento automático</div>
            <div className="font-medium">{settings?.default_followup_hours ?? 24} hs (horario comercial ARG)</div>
          </div>
        </div>

        <div className="pt-3 border-t border-border text-xs space-y-1">
          <div className="font-semibold text-foreground">Horarios comerciales activos</div>
          <div className="text-muted-foreground">Lunes a Viernes: 08:00 a 18:00 hs (corrido)</div>
          <div className="text-muted-foreground">Sábados: 08:00 a 12:30 hs · Domingos: Cerrado</div>
        </div>

        <div className="p-3 rounded-lg bg-background border border-dashed border-border text-xs text-muted-foreground">
          Plantillas corporativas pendientes de reemplazo: logotipo oficial, plantilla PDF A4 y plantilla Excel actual de Cyberlink.
        </div>
      </div>
    </div>
  );
}
