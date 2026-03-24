import type { SSHSession } from "./types";

export const DEFAULT_SESSIONS: SSHSession[] = [
  {
    id: "demo-1",
    name: "Production Server",
    host: "prod-web-01.example.com",
    port: 22,
    username: "deploy",
    authType: "key",
    color: "#3fb950",
  },
  {
    id: "demo-2",
    name: "Staging DB",
    host: "staging-db.internal",
    port: 22,
    username: "admin",
    authType: "password",
    color: "#d29922",
  },
  {
    id: "demo-3",
    name: "Dev Jumpbox",
    host: "jump.dev.example.com",
    port: 2222,
    username: "developer",
    authType: "key",
    color: "#58a6ff",
  },
];

export const DEFAULT_ENV: Record<string, string> = {
  HOME: "",
  USER: "",
  SHELL: "/bin/bash",
  PATH: "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin",
  LANG: "en_US.UTF-8",
  TERM: "xterm-256color",
  EDITOR: "vim",
};

let _idCounter = 0;
export function genId(): string {
  return `ln-${Date.now()}-${++_idCounter}`;
}
