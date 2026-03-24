export interface SSHSession {
  id: string;
  name: string;
  host: string;
  port: number;
  username: string;
  authType: "password" | "key";
  password?: string;
  color?: string;
  lastConnected?: number;
}

export type ConnectionStatus =
  | "disconnected"
  | "connecting"
  | "authenticating"
  | "connected"
  | "error";

export interface TerminalSegment {
  text: string;
  color?:
    | "green"
    | "red"
    | "yellow"
    | "blue"
    | "cyan"
    | "magenta"
    | "dimmed"
    | "white"
    | "bold";
}

export interface TerminalLine {
  id: string;
  type: "input" | "output" | "error" | "system" | "banner";
  content: string;
  timestamp: number;
  segments?: TerminalSegment[];
}

export interface FSNode {
  name: string;
  type: "file" | "directory" | "symlink";
  permissions: string;
  owner: string;
  group: string;
  size: number;
  modified: string;
  content?: string;
  children?: Record<string, FSNode>;
  target?: string;
}

export interface CommandContext {
  cwd: string;
  env: Record<string, string>;
  fs: FSNode;
  username: string;
  hostname: string;
  history: string[];
}

export interface CommandResult {
  output: TerminalLine[];
  newCwd?: string;
  newEnv?: Record<string, string>;
  clear?: boolean;
  disconnect?: boolean;
  stream?: (appendLine: (line: TerminalLine) => void) => () => void;
}

export type CommandHandler = (
  args: string[],
  context: CommandContext
) => CommandResult;
