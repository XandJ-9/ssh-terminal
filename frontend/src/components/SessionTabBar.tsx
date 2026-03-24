import type { SSHSession } from "@/lib/types";
import type { TerminalState } from "./Terminal";

interface Props {
  sessions: { session: SSHSession; state: TerminalState }[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onClose: (id: string) => void;
  onNew: () => void;
}

export function SessionTabBar({ sessions, activeId, onSelect, onClose, onNew }: Props) {
  if (sessions.length === 0) return null;

  return (
    <div className="flex items-center bg-[#161b22] border-b border-[#30363d] overflow-x-auto">
      {sessions.map(({ session, state }) => {
        const isActive = session.id === activeId;
        const statusColor =
          state.status === "connected" ? "bg-emerald-500" :
          state.status === "connecting" || state.status === "authenticating" ? "bg-yellow-500" :
          state.status === "error" ? "bg-red-500" : "bg-zinc-500";

        return (
          <div
            key={session.id}
            onClick={() => onSelect(session.id)}
            className={`flex items-center gap-2 px-4 py-2 cursor-pointer border-r border-[#30363d] text-[13px] select-none shrink-0 transition-colors ${
              isActive ? "bg-[#0d1117] text-white" : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${statusColor} ${
              state.status === "connecting" || state.status === "authenticating" ? "status-pulse" : ""
            }`} />
            <span className="font-mono truncate max-w-[160px]">
              {session.name || `${session.username}@${session.host}`}
            </span>
            <button
              onClick={(e) => { e.stopPropagation(); onClose(session.id); }}
              className="ml-1 w-4 h-4 flex items-center justify-center rounded hover:bg-white/10 text-zinc-500 hover:text-white transition-colors"
            >
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M2 2l6 6M8 2l-6 6" />
              </svg>
            </button>
          </div>
        );
      })}

      <button
        onClick={onNew}
        className="flex items-center gap-1.5 px-3 py-2 text-zinc-500 hover:text-zinc-200 text-[13px] shrink-0 transition-colors"
      >
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M6 1v10M1 6h10" />
        </svg>
        New
      </button>
    </div>
  );
}
