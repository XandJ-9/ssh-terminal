import { useState, useCallback, useRef } from "react";
import type { SSHSession, ConnectionStatus } from "@/lib/types";
import { DEFAULT_SESSIONS } from "@/lib/constants";
import { ConnectionPanel } from "@/components/ConnectionPanel";
import { Terminal, createTerminalState } from "@/components/Terminal";
import type { TerminalState } from "@/components/Terminal";
import { SessionTabBar } from "@/components/SessionTabBar";
import { StatusBar } from "@/components/StatusBar";

interface ActiveTerminal {
  session: SSHSession;
  state: TerminalState;
}

function App() {
  const [terminals, setTerminals] = useState<ActiveTerminal[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [showConnect, setShowConnect] = useState(true);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [savedSessions, setSavedSessions] = useState<SSHSession[]>(() => {
    try {
      const stored = localStorage.getItem("ssh-sessions");
      if (stored) return JSON.parse(stored) as SSHSession[];
    } catch { /* ignore */ }
    return DEFAULT_SESSIONS;
  });
  const wsRefs = useRef<Map<string, WebSocket>>(new Map());

  const activeTerminal = terminals.find((t) => t.session.id === activeId) || null;

  const handleConnect = useCallback(async (session: SSHSession) => {
    setConnectError(null);

    // Add terminal in "connecting" state
    const state = createTerminalState();
    state.status = "connecting";
    const newTerminal: ActiveTerminal = { session, state };
    setTerminals((prev) => [...prev, newTerminal]);
    setActiveId(session.id);
    setShowConnect(false);

    try {
      // Call the backend to establish SSH connection
      const res = await fetch("/api/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          host: session.host,
          port: session.port,
          username: session.username,
          auth_type: session.authType,
          password: session.password,
          private_key: session.authType === "key" ? session.password : undefined,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: "Connection failed" }));
        throw new Error(err.detail || "Connection failed");
      }

      const data = await res.json();
      const backendSessionId: string = data.session_id;

      // Open WebSocket for terminal I/O
      const wsProtocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(`${wsProtocol}//${window.location.host}/api/ws/${backendSessionId}`);

      ws.onopen = () => {
        setTerminals((prev) =>
          prev.map((t) =>
            t.session.id === session.id
              ? {
                  ...t,
                  state: {
                    ...t.state,
                    status: "connected" as ConnectionStatus,
                    connectedAt: Date.now(),
                    backendSessionId,
                    ws,
                  },
                }
              : t
          )
        );
      };

      ws.onerror = () => {
        setTerminals((prev) =>
          prev.map((t) =>
            t.session.id === session.id
              ? { ...t, state: { ...t.state, status: "error" as ConnectionStatus } }
              : t
          )
        );
      };

      wsRefs.current.set(session.id, ws);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Connection failed";
      setConnectError(message);
      setTerminals((prev) =>
        prev.map((t) =>
          t.session.id === session.id
            ? { ...t, state: { ...t.state, status: "error" as ConnectionStatus } }
            : t
        )
      );
    }

    // Auto-save session (without password)
    setSavedSessions((prev) => {
      const exists = prev.some(
        (s) => s.host === session.host && s.username === session.username && s.port === session.port
      );
      if (exists) return prev;
      const safe = { ...session, password: undefined };
      const updated = [...prev, safe];
      localStorage.setItem("ssh-sessions", JSON.stringify(updated));
      return updated;
    });
  }, []);

  const handleStatusChange = useCallback(
    (id: string, status: ConnectionStatus) => {
      setTerminals((prev) =>
        prev.map((t) =>
          t.session.id === id
            ? { ...t, state: { ...t.state, status, connectedAt: status === "disconnected" ? null : t.state.connectedAt } }
            : t
        )
      );
    },
    []
  );

  const handleClose = useCallback(
    (id: string) => {
      // Close the WebSocket and clean up the backend session
      const ws = wsRefs.current.get(id);
      if (ws) {
        ws.close();
        wsRefs.current.delete(id);
      }
      const terminal = terminals.find((t) => t.session.id === id);
      if (terminal?.state.backendSessionId) {
        fetch(`/api/sessions/${terminal.state.backendSessionId}`, { method: "DELETE" }).catch(() => {});
      }

      setTerminals((prev) => prev.filter((t) => t.session.id !== id));
      setActiveId((prevActive) => {
        if (prevActive !== id) return prevActive;
        const remaining = terminals.filter((t) => t.session.id !== id);
        if (remaining.length > 0) return remaining[remaining.length - 1].session.id;
        setShowConnect(true);
        return null;
      });
    },
    [terminals]
  );

  const handleDeleteSaved = useCallback((id: string) => {
    setSavedSessions((prev) => {
      const updated = prev.filter((s) => s.id !== id);
      localStorage.setItem("ssh-sessions", JSON.stringify(updated));
      return updated;
    });
  }, []);

  return (
    <div className="h-screen flex flex-col bg-[#0d1117] text-white overflow-hidden">
      {/* Top bar */}
      <div className="flex items-center justify-between px-4 py-2 bg-[#161b22] border-b border-[#30363d] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded bg-emerald-600 flex items-center justify-center">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
              <path d="M7 12l4 4M7 12l4-4M15 16h2" />
            </svg>
          </div>
          <span className="text-sm font-semibold text-zinc-200">WebSSH</span>
          <span className="text-[10px] bg-emerald-600/20 text-emerald-400 px-1.5 py-0.5 rounded font-mono">v1.0</span>
        </div>
        <div className="flex items-center gap-2">
          {!showConnect && (
            <button onClick={() => setShowConnect(true)}
              className="flex items-center gap-1.5 px-3 py-1 text-xs text-zinc-400 hover:text-white bg-white/5 hover:bg-white/10 rounded transition-colors">
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M6 1v10M1 6h10" /></svg>
              New Connection
            </button>
          )}
          {showConnect && terminals.length > 0 && (
            <button onClick={() => setShowConnect(false)}
              className="flex items-center gap-1.5 px-3 py-1 text-xs text-zinc-400 hover:text-white bg-white/5 hover:bg-white/10 rounded transition-colors">
              Back to Terminal
            </button>
          )}
        </div>
      </div>

      {/* Tab bar */}
      {!showConnect && (
        <SessionTabBar
          sessions={terminals}
          activeId={activeId}
          onSelect={setActiveId}
          onClose={handleClose}
          onNew={() => setShowConnect(true)}
        />
      )}

      {/* Main content */}
      <div className="flex-1 overflow-hidden flex flex-col">
        {showConnect ? (
          <ConnectionPanel
            onConnect={handleConnect}
            savedSessions={savedSessions}
            onDeleteSaved={handleDeleteSaved}
          />
        ) : activeTerminal ? (
          <Terminal
            session={activeTerminal.session}
            terminalState={activeTerminal.state}
            onStatusChange={(status) => handleStatusChange(activeTerminal.session.id, status)}
          />
        ) : (
          <div className="h-full flex items-center justify-center text-zinc-500 text-sm">
            No active session
          </div>
        )}
      </div>

      {/* Status bar */}
      {!showConnect && (
        <StatusBar
          session={activeTerminal?.session || null}
          terminalState={activeTerminal?.state || null}
        />
      )}
    </div>
  );
}

export default App;
