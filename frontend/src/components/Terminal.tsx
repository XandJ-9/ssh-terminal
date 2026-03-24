import { useRef, useEffect, useState, useCallback } from "react";
import type { SSHSession, ConnectionStatus } from "@/lib/types";

interface Props {
  session: SSHSession;
  terminalState: TerminalState;
  onStatusChange: (status: ConnectionStatus) => void;
}

export interface TerminalState {
  status: ConnectionStatus;
  connectedAt: number | null;
  backendSessionId: string | null;
  ws: WebSocket | null;
}

export function createTerminalState(): TerminalState {
  return {
    status: "disconnected",
    connectedAt: null,
    backendSessionId: null,
    ws: null,
  };
}

/** Strip ANSI escape sequences from raw terminal output */
function stripAnsi(text: string): string {
  return text
    .replace(/\x1b\[[0-9;]*[a-zA-Z]/g, "")
    .replace(/\x1b\][^\x07]*\x07/g, "")
    .replace(/\x1b[()][0-9A-Z]/g, "")
    .replace(/\x1b[>=<]/g, "")
    .replace(/\x07/g, "");
}

/** Process a single raw line: handle \r (carriage return) and strip ANSI */
function processLine(line: string): string {
  // \r without \n overwrites from the beginning of the line
  const parts = line.split("\r");
  let result = parts[parts.length - 1] || "";
  // Handle backspace
  const chars: string[] = [];
  for (const ch of result) {
    if (ch === "\b" || ch === "\x7f") {
      chars.pop();
    } else {
      chars.push(ch);
    }
  }
  return stripAnsi(chars.join(""));
}

export function Terminal({ session, terminalState: st, onStatusChange }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const bufferRef = useRef("");
  const [displayLines, setDisplayLines] = useState<string[]>([]);
  const [currentLine, setCurrentLine] = useState("");

  // Auto-scroll on new content
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [displayLines, currentLine]);

  // Focus the container when status changes to connected
  useEffect(() => {
    if (st.status === "connected") {
      containerRef.current?.focus();
    }
  }, [st.status]);

  // Process incoming data from WebSocket
  const appendOutput = useCallback((data: string) => {
    bufferRef.current += data;

    const normalized = bufferRef.current.replace(/\r\n/g, "\n");
    const parts = normalized.split("\n");

    if (parts.length > 1) {
      const completeLines = parts.slice(0, -1).map(processLine);
      setDisplayLines((prev) => [...prev, ...completeLines]);
      bufferRef.current = parts[parts.length - 1];
    } else {
      bufferRef.current = normalized;
    }

    setCurrentLine(processLine(bufferRef.current));
  }, []);

  // Listen to WebSocket messages
  useEffect(() => {
    const ws = st.ws;
    if (!ws) return;

    const onMessage = (event: MessageEvent) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === "output" && msg.data) {
          appendOutput(msg.data);
        }
      } catch {
        // Ignore malformed messages
      }
    };

    const onClose = () => {
      onStatusChange("disconnected");
    };

    const onError = () => {
      onStatusChange("error");
    };

    ws.addEventListener("message", onMessage);
    ws.addEventListener("close", onClose);
    ws.addEventListener("error", onError);

    return () => {
      ws.removeEventListener("message", onMessage);
      ws.removeEventListener("close", onClose);
      ws.removeEventListener("error", onError);
    };
  }, [st.ws, appendOutput, onStatusChange]);

  // Send data to the SSH channel via WebSocket
  const sendInput = useCallback(
    (data: string) => {
      if (st.ws && st.ws.readyState === WebSocket.OPEN) {
        st.ws.send(JSON.stringify({ type: "input", data }));
      }
    },
    [st.ws]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (st.status !== "connected") return;

      const keyMap: Record<string, string> = {
        Enter: "\r",
        Backspace: "\x7f",
        Delete: "\x1b[3~",
        Tab: "\t",
        Escape: "\x1b",
        ArrowUp: "\x1b[A",
        ArrowDown: "\x1b[B",
        ArrowRight: "\x1b[C",
        ArrowLeft: "\x1b[D",
        Home: "\x1b[H",
        End: "\x1b[F",
      };

      // Ctrl key combos
      if (e.ctrlKey && e.key.length === 1) {
        e.preventDefault();
        const code = e.key.toLowerCase().charCodeAt(0) - 96;
        if (code >= 1 && code <= 26) {
          // Ctrl+L clears the local display as well
          if (e.key === "l") {
            setDisplayLines([]);
            setCurrentLine("");
            bufferRef.current = "";
          }
          sendInput(String.fromCharCode(code));
        }
        return;
      }

      if (keyMap[e.key]) {
        e.preventDefault();
        sendInput(keyMap[e.key]);
        return;
      }

      // Regular printable character
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        sendInput(e.key);
      }
    },
    [st.status, sendInput]
  );

  const handlePaste = useCallback(
    (e: React.ClipboardEvent) => {
      e.preventDefault();
      const text = e.clipboardData.getData("text");
      if (text) sendInput(text);
    },
    [sendInput]
  );

  const handleClick = () => containerRef.current?.focus();

  // ── Status screens ──────────────────────────
  if (st.status === "connecting") {
    return (
      <div className="flex-1 bg-[#0d1117] flex flex-col items-center justify-center gap-3 text-zinc-400 text-[13px]">
        <div className="w-5 h-5 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
        <span>Connecting to {session.host}:{session.port}...</span>
      </div>
    );
  }

  if (st.status === "error") {
    return (
      <div className="flex-1 bg-[#0d1117] flex flex-col items-center justify-center gap-2 text-red-400 text-[13px]">
        <span>Connection failed.</span>
      </div>
    );
  }

  if (st.status === "disconnected" && displayLines.length > 0) {
    return (
      <div className="flex-1 bg-[#0d1117] flex flex-col items-center justify-center gap-2 text-zinc-500 text-[13px]">
        <span>Connection closed.</span>
      </div>
    );
  }

  if (st.status === "disconnected") {
    return (
      <div className="flex-1 bg-[#0d1117] flex flex-col items-center justify-center gap-2 text-zinc-500 text-[13px]">
        <span>Select a session to connect.</span>
      </div>
    );
  }

  // ── Connected terminal ──────────────────────
  return (
    <div
      ref={containerRef}
      tabIndex={0}
      className="flex-1 bg-[#0d1117] overflow-hidden cursor-text terminal-area outline-none"
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      onPaste={handlePaste}
    >
      <div ref={scrollRef} className="h-full overflow-y-auto px-4 pt-3 pb-1 terminal-output">
        <div className="min-h-full flex flex-col justify-end">
          {displayLines.map((line, i) => (
            <div
              key={i}
              className="leading-6 whitespace-pre-wrap break-all text-[13px] text-zinc-300"
            >
              {line}
            </div>
          ))}
          {/* Current (partial) line with blinking cursor */}
          <div className="leading-6 whitespace-pre-wrap break-all text-[13px] text-zinc-300">
            {currentLine}
            <span className="inline-block w-[7px] h-[15px] bg-emerald-400 align-middle animate-pulse" />
          </div>
        </div>
      </div>
    </div>
  );
}
