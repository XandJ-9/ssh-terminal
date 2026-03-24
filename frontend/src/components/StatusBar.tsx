import { useState, useEffect } from "react";
import type { SSHSession } from "@/lib/types";
import type { TerminalState } from "./Terminal";

interface Props {
  session: SSHSession | null;
  terminalState: TerminalState | null;
}

export function StatusBar({ session, terminalState }: Props) {
  const [elapsed, setElapsed] = useState("");

  useEffect(() => {
    if (!terminalState?.connectedAt) { setElapsed(""); return; }
    const tick = () => {
      const diff = Math.floor((Date.now() - (terminalState.connectedAt || 0)) / 1000);
      const m = Math.floor(diff / 60);
      const s = diff % 60;
      setElapsed(`${m}m ${String(s).padStart(2, "0")}s`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [terminalState?.connectedAt]);

  if (!session || !terminalState) {
    return (
      <div className="flex items-center justify-between px-4 py-1.5 bg-[#161b22] border-t border-[#30363d] text-xs font-mono text-zinc-500">
        <span>No active session</span>
        <span>WebSSH v1.0</span>
      </div>
    );
  }

  const { status } = terminalState;

  const statusLabel: Record<string, string> = {
    disconnected: "Disconnected",
    connecting: "Connecting...",
    authenticating: "Authenticating...",
    connected: "Connected",
    error: "Error",
  };

  const statusDotColor: Record<string, string> = {
    disconnected: "bg-zinc-500",
    connecting: "bg-yellow-500",
    authenticating: "bg-yellow-500",
    connected: "bg-emerald-500",
    error: "bg-red-500",
  };

  const statusTextColor: Record<string, string> = {
    disconnected: "text-zinc-500",
    connecting: "text-yellow-400",
    authenticating: "text-yellow-400",
    connected: "text-emerald-400",
    error: "text-red-400",
  };

  return (
    <div className="flex items-center justify-between px-4 py-1.5 bg-[#161b22] border-t border-[#30363d] text-xs font-mono">
      <div className="flex items-center gap-4">
        <span className={statusTextColor[status]}>
          <span className={`inline-block w-1.5 h-1.5 rounded-full mr-1.5 ${statusDotColor[status]} ${status === "connecting" || status === "authenticating" ? "status-pulse" : ""}`} />
          {statusLabel[status]}
        </span>
        <span className="text-zinc-500">
          {session.username}@{session.host}:{session.port}
        </span>
      </div>
      <div className="flex items-center gap-4 text-zinc-600">
        {status === "connected" && elapsed && <span>{elapsed}</span>}
        <span>UTF-8</span>
      </div>
    </div>
  );
}
