import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlertCircle, ArrowRight, BookOpen, CheckCircle2, LoaderCircle, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { useLocation } from "wouter";

export default function LoginPage() {
  const [, setLocation] = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [conflict, setConflict] = useState<{ id: number; deviceLabel: string; lastSeenAt: string }[]>([]);

  function deviceId() {
    const key = "fepi-device-id";
    let value = localStorage.getItem(key);
    if (!value) { value = crypto.randomUUID(); localStorage.setItem(key, value); }
    return value;
  }

  async function submit(event: React.FormEvent<HTMLFormElement>, revokeSessionIds: number[] = []) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password, deviceId: deviceId(), deviceLabel: navigator.userAgent.includes("Mobile") ? "Navegador móvel" : "Navegador", revokeSessionIds }),
      });
      const body = await response.json().catch(() => ({}));
      if (response.status === 409 && body.error === "SESSION_CONFLICT") {
        setConflict(body.sessions ?? []);
        return;
      }
      if (!response.ok) throw new Error(typeof body.error === "string" ? body.error : "Não foi possível entrar");
      setLocation("/");
      window.location.reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível entrar");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="grid min-h-screen bg-background lg:grid-cols-[minmax(18rem,0.8fr)_minmax(28rem,1.2fr)]">
      <section className="relative hidden overflow-hidden bg-[#17342d] px-10 py-12 text-white lg:flex lg:flex-col lg:justify-between xl:px-16">
        <div className="absolute -right-24 -top-24 size-72 rounded-full border-[32px] border-[#d6aa4a]/20" aria-hidden="true" />
        <div className="absolute -bottom-32 -left-20 size-80 rounded-full border-[24px] border-[#7fae8c]/20" aria-hidden="true" />
        <div className="relative flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-2xl bg-[#d6aa4a] text-lg font-bold text-[#17342d]">F</span>
          <div>
            <p className="font-semibold tracking-tight">FEPI ERP</p>
            <p className="text-xs uppercase tracking-[0.2em] text-[#b8d1c0]">Livraria Ramiro Gama</p>
          </div>
        </div>
        <div className="relative max-w-md space-y-6">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#d6aa4a]">Operação protegida</p>
          <h2 className="font-serif text-4xl font-semibold leading-tight xl:text-5xl">Um acervo vivo, com clareza em cada movimento.</h2>
          <p className="max-w-sm text-sm leading-7 text-[#d6e7df]">Catálogo, estoque, caixa e relatórios em um só lugar, com rastreabilidade para a equipe da FEPI.</p>
          <div className="flex items-center gap-2 text-sm text-[#d6e7df]"><CheckCircle2 className="size-4 text-[#9dccaa]" /> Sessão protegida e auditável</div>
        </div>
        <p className="relative max-w-sm text-xs leading-5 text-[#b8d1c0]">Acesso restrito a usuários autorizados. Nunca compartilhe sua senha.</p>
      </section>

      <section className="flex items-center justify-center px-4 py-8 sm:px-8 sm:py-12">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="flex size-10 items-center justify-center rounded-xl bg-[#d6aa4a] text-sm font-bold text-[#17342d]">F</span>
            <div><p className="font-semibold text-foreground">FEPI ERP</p><p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Livraria Ramiro Gama</p></div>
          </div>
          <header className="mb-8">
            <p className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-primary"><BookOpen className="size-4" /> Área restrita</p>
            <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">Entrar no ERP + PDV</h1>
            <p className="mt-3 max-w-[42ch] text-sm leading-6 text-muted-foreground">Use seu e-mail institucional e sua senha local para continuar.</p>
          </header>
          <form className="space-y-5" onSubmit={submit} aria-busy={pending}>
            <div className="space-y-2"><Label htmlFor="email">E-mail</Label><Input id="email" type="email" autoComplete="username" autoFocus required value={email} onChange={event => setEmail(event.target.value)} /></div>
            <div className="space-y-2"><Label htmlFor="password">Senha</Label><Input id="password" type="password" autoComplete="current-password" minLength={12} required value={password} onChange={event => setPassword(event.target.value)} /></div>
            {error ? <p role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-3 text-sm text-red-800"><AlertCircle className="mt-0.5 size-4 shrink-0" /> <span>{error}</span></p> : null}
            {conflict.length ? <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-4 text-sm text-amber-950"><p className="flex items-center gap-2 font-semibold"><ShieldCheck className="size-4" /> Já existe uma sessão ativa</p><p className="mt-2 leading-6">Sessão: {conflict[0].deviceLabel}. Última atividade: {new Date(conflict[0].lastSeenAt).toLocaleString("pt-BR")}.</p><Button type="button" variant="outline" className="mt-3 w-full" onClick={() => submit({ preventDefault: () => {} } as React.FormEvent<HTMLFormElement>, conflict.map(session => session.id))}>Encerrar sessão anterior e entrar<ArrowRight className="size-4" /></Button></div> : null}
            <Button type="submit" disabled={pending} className="w-full bg-primary text-primary-foreground hover:bg-[#17342d]">{pending ? <><LoaderCircle className="size-4 animate-spin" /> Entrando...</> : <>Entrar<ArrowRight className="size-4" /></>}</Button>
          </form>
          <p className="mt-8 border-t border-border pt-4 text-xs leading-5 text-muted-foreground">Recuperação de senha e MFA ainda não estão habilitados. Não compartilhe sua senha.</p>
        </div>
      </section>
    </main>
  );
}
