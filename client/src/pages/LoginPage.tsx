import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
    <main className="flex min-h-screen items-center justify-center bg-[#f4f8f3] px-4 py-10">
      <section className="w-full max-w-md rounded-3xl border border-[#dbe8df] bg-white p-8 shadow-[0_20px_60px_rgba(24,85,71,0.12)]">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#185547]">FEPI · Livraria Ramiro Gama</p>
        <h1 className="mt-3 font-serif text-3xl font-semibold text-[#17342d]">Entrar no ERP + PDV</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">Use seu e-mail institucional e sua senha local.</p>
        <form className="mt-8 space-y-5" onSubmit={submit}>
          <div className="space-y-2"><Label htmlFor="email">E-mail</Label><Input id="email" type="email" autoComplete="username" required value={email} onChange={event => setEmail(event.target.value)} /></div>
          <div className="space-y-2"><Label htmlFor="password">Senha</Label><Input id="password" type="password" autoComplete="current-password" minLength={12} required value={password} onChange={event => setPassword(event.target.value)} /></div>
          {error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
          {conflict.length ? <div className="rounded-lg bg-amber-50 px-3 py-3 text-sm text-amber-900"><p className="font-semibold">Já existe uma sessão ativa para este usuário.</p><p className="mt-1">Sessão: {conflict[0].deviceLabel}. Última atividade: {new Date(conflict[0].lastSeenAt).toLocaleString("pt-BR")}.</p><Button type="button" variant="outline" className="mt-3 w-full" onClick={() => submit({ preventDefault: () => {} } as React.FormEvent<HTMLFormElement>, conflict.map(session => session.id))}>Encerrar sessão anterior e entrar</Button></div> : null}
          <Button type="submit" disabled={pending} className="w-full bg-[#185547] hover:bg-[#17342d]">{pending ? "Entrando..." : "Entrar"}</Button>
        </form>
        <p className="mt-6 text-xs leading-5 text-slate-500">Recuperação de senha e MFA ainda não estão habilitados. Não compartilhe sua senha.</p>
      </section>
    </main>
  );
}
