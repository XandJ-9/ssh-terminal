import { useState } from "react";
import type { SSHSession } from "@/lib/types";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import { Textarea } from "./ui/textarea";

interface Props {
  onConnect: (session: SSHSession) => void;
  savedSessions: SSHSession[];
  onDeleteSaved: (id: string) => void;
}

export function ConnectionPanel({ onConnect, savedSessions, onDeleteSaved }: Props) {
  const [form, setForm] = useState({
    name: "", host: "", port: 22, username: "",
    authType: "password" as "password" | "key",
    password: "", privateKey: "",
  });

  const handleConnect = () => {
    if (!form.host || !form.username) return;
    onConnect({
      id: crypto.randomUUID(),
      name: form.name || `${form.username}@${form.host}`,
      host: form.host, port: form.port, username: form.username,
      authType: form.authType, password: form.password,
    });
  };

  const handleQuickConnect = (s: SSHSession) => {
    setForm({ name: s.name, host: s.host, port: s.port, username: s.username,
      authType: s.authType, password: "", privateKey: "" });
  };

  const canConnect = form.host.trim() && form.username.trim() &&
    (form.authType === "password" ? form.password.trim() : form.privateKey.trim());

  return (
    <div className="h-full flex items-center justify-center p-6">
      <div className="w-full max-w-lg">
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-1">
            <div className="w-8 h-8 rounded bg-emerald-600 flex items-center justify-center">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
                <rect x="2" y="3" width="20" height="18" rx="2" />
                <path d="M7 12l4 4M7 12l4-4M15 16h2" />
              </svg>
            </div>
            <h1 className="text-lg font-semibold text-foreground">SSH Terminal</h1>
          </div>
          <p className="text-sm text-muted-foreground ml-11">Connect to remote servers via SSH</p>
        </div>

        <div className="bg-card border border-border rounded-lg overflow-hidden">
          <Tabs defaultValue="manual" className="w-full">
            <TabsList className="w-full rounded-none border-b bg-muted/40 h-10">
              <TabsTrigger value="manual" className="flex-1 text-xs">New Connection</TabsTrigger>
              <TabsTrigger value="saved" className="flex-1 text-xs">Saved ({savedSessions.length})</TabsTrigger>
            </TabsList>

            <TabsContent value="manual" className="p-4 space-y-4 mt-0">
              <div>
                <Label className="text-xs text-muted-foreground">Connection Name (optional)</Label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Production Server" className="mt-1 h-9 text-sm" />
              </div>
              <div className="flex gap-3">
                <div className="flex-1">
                  <Label className="text-xs text-muted-foreground">Host</Label>
                  <Input value={form.host} onChange={(e) => setForm({ ...form, host: e.target.value })} placeholder="192.168.1.100" className="mt-1 h-9 text-sm font-mono" />
                </div>
                <div className="w-24">
                  <Label className="text-xs text-muted-foreground">Port</Label>
                  <Input type="number" value={form.port} onChange={(e) => setForm({ ...form, port: parseInt(e.target.value) || 22 })} className="mt-1 h-9 text-sm font-mono" />
                </div>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Username</Label>
                <Input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} placeholder="root" className="mt-1 h-9 text-sm font-mono" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Authentication</Label>
                <div className="flex gap-2 mt-1">
                  {(["password", "key"] as const).map((t) => (
                    <button key={t} onClick={() => setForm({ ...form, authType: t })}
                      className={`flex-1 px-3 py-1.5 text-xs rounded border transition-colors ${form.authType === t ? "bg-emerald-600 text-white border-emerald-600" : "bg-transparent text-muted-foreground border-border hover:border-foreground/30"}`}>
                      {t === "password" ? "Password" : "Private Key"}
                    </button>
                  ))}
                </div>
              </div>
              {form.authType === "password" ? (
                <div>
                  <Label className="text-xs text-muted-foreground">Password</Label>
                  <Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="Enter password" className="mt-1 h-9 text-sm"
                    onKeyDown={(e) => { if (e.key === "Enter" && canConnect) handleConnect(); }} />
                </div>
              ) : (
                <div>
                  <Label className="text-xs text-muted-foreground">Private Key</Label>
                  <Textarea value={form.privateKey} onChange={(e) => setForm({ ...form, privateKey: e.target.value })}
                    placeholder={"-----BEGIN OPENSSH PRIVATE KEY-----\n..."} className="mt-1 text-xs font-mono h-28 resize-none" />
                </div>
              )}
              <Button onClick={handleConnect} disabled={!canConnect} className="w-full h-9 text-sm bg-emerald-600 hover:bg-emerald-700 text-white">Connect</Button>
            </TabsContent>

            <TabsContent value="saved" className="p-4 mt-0">
              {savedSessions.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground text-sm">No saved connections yet.<br /><span className="text-xs">Connected sessions are saved automatically.</span></div>
              ) : (
                <div className="space-y-2">
                  {savedSessions.map((s) => (
                    <div key={s.id} className="flex items-center justify-between p-3 rounded-md border border-border hover:bg-muted/50 cursor-pointer transition-colors group"
                      onClick={() => handleQuickConnect(s)}>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          {s.color && <span className="w-2 h-2 rounded-full shrink-0" style={{ background: s.color }} />}
                          <span className="text-sm font-medium truncate">{s.name}</span>
                        </div>
                        <div className="text-xs text-muted-foreground font-mono">{s.username}@{s.host}:{s.port}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Button size="sm" variant="ghost" className="h-7 text-xs opacity-0 group-hover:opacity-100"
                          onClick={(e) => { e.stopPropagation(); onDeleteSaved(s.id); }}>Delete</Button>
                        <Button size="sm" className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700 text-white">Connect</Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
        <p className="text-xs text-muted-foreground text-center mt-4">Simulated SSH terminal — type <code className="bg-muted px-1 rounded">help</code> after connecting</p>
      </div>
    </div>
  );
}
