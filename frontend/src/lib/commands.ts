import type {
  CommandHandler,
  CommandContext,
  CommandResult,
  TerminalLine,
  TerminalSegment,
} from "./types";
import { genId } from "./constants";
import { resolvePath, getNode, listDirectory } from "./filesystem";

function ln(
  type: TerminalLine["type"],
  content: string,
  segments?: TerminalSegment[]
): TerminalLine {
  return { id: genId(), type, content, timestamp: Date.now(), segments };
}

function out(content: string, segments?: TerminalSegment[]): TerminalLine {
  return ln("output", content, segments);
}

function err(content: string): TerminalLine {
  return ln("error", content);
}

// ── ls ──────────────────────────────────────────────
const handleLs: CommandHandler = (args, ctx) => {
  const flags = args.filter((a) => a.startsWith("-")).join("");
  const showAll = flags.includes("a");
  const longFmt = flags.includes("l");
  const humanReadable = flags.includes("h");
  const target = args.find((a) => !a.startsWith("-")) || ctx.cwd;

  const absPath = resolvePath(ctx.cwd, target, ctx.username);
  const node = getNode(ctx.fs, absPath);
  if (!node) return { output: [err(`ls: cannot access '${target}': No such file or directory`)] };
  if (node.type !== "directory") {
    if (longFmt) {
      return { output: [out(formatLsLine(node, humanReadable))] };
    }
    return { output: [out(node.name)] };
  }

  const entries = listDirectory(node, showAll);
  entries.sort((a, b) => a.name.localeCompare(b.name));

  if (showAll && node.children) {
    // Add . and ..
  }

  if (longFmt) {
    const lines: TerminalLine[] = [
      out(`total ${entries.length * 4}`),
    ];
    for (const e of entries) {
      const line = formatLsLine(e, humanReadable);
      const nameColor = e.type === "directory" ? "blue" : e.permissions.includes("x") && e.type === "file" ? "green" : "white";
      lines.push(
        out(line, [
          { text: `${e.permissions}  1 ${e.owner.padEnd(8)} ${e.group.padEnd(8)} `, color: "dimmed" },
          { text: fmtSize(e.size, humanReadable).padStart(8) + " ", color: "white" },
          { text: e.modified + " ", color: "dimmed" },
          { text: e.name, color: nameColor as TerminalSegment["color"] },
        ])
      );
    }
    return { output: lines };
  }

  // short format
  const names = entries.map((e) => {
    const color: TerminalSegment["color"] =
      e.type === "directory" ? "blue" : e.permissions.includes("x") && e.type === "file" ? "green" : "white";
    return { text: e.name + "  ", color };
  });
  return { output: [out(names.map((n) => n.text).join(""), names)] };
};

function formatLsLine(e: { permissions: string; owner: string; group: string; size: number; modified: string; name: string }, human: boolean): string {
  return `${e.permissions}  1 ${e.owner.padEnd(8)} ${e.group.padEnd(8)} ${fmtSize(e.size, human).padStart(8)} ${e.modified} ${e.name}`;
}

function fmtSize(bytes: number, human: boolean): string {
  if (!human) return String(bytes);
  if (bytes < 1024) return bytes + "B";
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + "K";
  if (bytes < 1073741824) return (bytes / 1048576).toFixed(1) + "M";
  return (bytes / 1073741824).toFixed(1) + "G";
}

// ── cd ──────────────────────────────────────────────
const handleCd: CommandHandler = (args, ctx) => {
  const target = args[0] || "~";
  const absPath = resolvePath(ctx.cwd, target, ctx.username);
  const node = getNode(ctx.fs, absPath);
  if (!node) return { output: [err(`-bash: cd: ${target}: No such file or directory`)] };
  if (node.type !== "directory") return { output: [err(`-bash: cd: ${target}: Not a directory`)] };
  return { output: [], newCwd: absPath };
};

// ── pwd ─────────────────────────────────────────────
const handlePwd: CommandHandler = (_args, ctx) => ({
  output: [out(ctx.cwd)],
});

// ── cat ─────────────────────────────────────────────
const handleCat: CommandHandler = (args, ctx) => {
  if (args.length === 0) return { output: [err("cat: missing operand")] };
  const lines: TerminalLine[] = [];
  for (const arg of args) {
    const absPath = resolvePath(ctx.cwd, arg, ctx.username);
    const node = getNode(ctx.fs, absPath);
    if (!node) { lines.push(err(`cat: ${arg}: No such file or directory`)); continue; }
    if (node.type === "directory") { lines.push(err(`cat: ${arg}: Is a directory`)); continue; }
    if (node.content) {
      node.content.split("\n").forEach((l) => lines.push(out(l)));
    }
  }
  return { output: lines };
};

// ── echo ────────────────────────────────────────────
const handleEcho: CommandHandler = (args, ctx) => {
  const text = args
    .join(" ")
    .replace(/\$(\w+)/g, (_, v) => ctx.env[v] ?? "");
  return { output: [out(text)] };
};

// ── whoami ──────────────────────────────────────────
const handleWhoami: CommandHandler = (_args, ctx) => ({
  output: [out(ctx.username)],
});

// ── hostname ────────────────────────────────────────
const handleHostname: CommandHandler = (_args, ctx) => ({
  output: [out(ctx.hostname)],
});

// ── uname ───────────────────────────────────────────
const handleUname: CommandHandler = (args, ctx) => {
  if (args.includes("-a") || args.includes("--all"))
    return { output: [out(`Linux ${ctx.hostname} 5.15.0-91-generic #101-Ubuntu SMP Tue Nov 14 13:30:08 UTC 2023 x86_64 x86_64 x86_64 GNU/Linux`)] };
  return { output: [out("Linux")] };
};

// ── date ────────────────────────────────────────────
const handleDate: CommandHandler = () => {
  const d = new Date();
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    output: [out(`${days[d.getDay()]} ${months[d.getMonth()]} ${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())} CST ${d.getFullYear()}`)],
  };
};

// ── uptime ──────────────────────────────────────────
const handleUptime: CommandHandler = () => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    output: [out(` ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())} up 47 days,  3:12,  1 user,  load average: 0.12, 0.08, 0.05`)],
  };
};

// ── ps ──────────────────────────────────────────────
const handlePs: CommandHandler = (_args, ctx) => {
  const header = "USER       PID %CPU %MEM    VSZ   RSS TTY      STAT START   TIME COMMAND";
  const procs = [
    `root         1  0.0  0.1 169356 11832 ?        Ss   Mar20   0:12 /sbin/init`,
    `root         2  0.0  0.0      0     0 ?        S    Mar20   0:00 [kthreadd]`,
    `root       345  0.0  0.2 107984 18944 ?        Ss   Mar20   0:05 /usr/sbin/sshd -D`,
    `root       412  0.1  0.3 214568 28416 ?        Ss   Mar20   2:34 /usr/sbin/nginx -g daemon on;`,
    `www-data   413  0.0  0.1 215240 12288 ?        S    Mar20   0:45 nginx: worker process`,
    `root       567  0.0  0.1  72308  9856 ?        Ss   Mar20   0:01 /usr/sbin/cron -f`,
    `syslog     234  0.0  0.1 224344  8704 ?        Ssl  Mar20   0:18 /usr/sbin/rsyslogd`,
    `${ctx.username.padEnd(8)} 5678  0.0  0.1  21472  8448 ?        Ss   08:15   0:00 sshd: ${ctx.username}@pts/0`,
    `${ctx.username.padEnd(8)} 5679  0.0  0.0  10084  5120 pts/0    Ss   08:15   0:00 -bash`,
    `${ctx.username.padEnd(8)} 6789  0.0  0.0  11000  3456 pts/0    R+   ${new Date().toTimeString().slice(0,5)}   0:00 ps aux`,
  ];
  return { output: [out(header), ...procs.map((p) => out(p))] };
};

// ── df ──────────────────────────────────────────────
const handleDf: CommandHandler = (args) => {
  const human = args.includes("-h");
  if (human) {
    return {
      output: [
        out("Filesystem      Size  Used Avail Use% Mounted on"),
        out("/dev/sda1        49G   17G   30G  37% /"),
        out("tmpfs           7.8G     0  7.8G   0% /dev/shm"),
        out("/dev/sda2       976M  130M  780M  15% /boot"),
        out("tmpfs           1.6G  1.1M  1.6G   1% /run"),
      ],
    };
  }
  return {
    output: [
      out("Filesystem     1K-blocks     Used Available Use% Mounted on"),
      out("/dev/sda1       51475068 17301356  31530420  36% /"),
      out("tmpfs            8192000        0   8192000   0% /dev/shm"),
      out("/dev/sda2         999320   133120    797372  15% /boot"),
    ],
  };
};

// ── free ────────────────────────────────────────────
const handleFree: CommandHandler = (args) => {
  if (args.includes("-h") || args.includes("-m")) {
    return {
      output: [
        out("               total        used        free      shared  buff/cache   available"),
        out("Mem:           15Gi       8.2Gi       4.3Gi       256Mi       3.1Gi       7.8Gi"),
        out("Swap:          2.0Gi          0B       2.0Gi"),
      ],
    };
  }
  return {
    output: [
      out("               total        used        free      shared  buff/cache   available"),
      out("Mem:        16384000     8601600     4521344      262144     3260928     8234560"),
      out("Swap:        2097152           0     2097152"),
    ],
  };
};

// ── ifconfig / ip ───────────────────────────────────
const handleIfconfig: CommandHandler = () => ({
  output: [
    out("eth0: flags=4163<UP,BROADCAST,RUNNING,MULTICAST>  mtu 1500"),
    out("        inet 10.0.2.15  netmask 255.255.255.0  broadcast 10.0.2.255"),
    out("        inet6 fe80::a00:27ff:fe8d:c04d  prefixlen 64  scopeid 0x20<link>"),
    out("        ether 08:00:27:8d:c0:4d  txqueuelen 1000  (Ethernet)"),
    out("        RX packets 125432  bytes 98765432 (94.1 MiB)"),
    out("        TX packets 87654  bytes 12345678 (11.7 MiB)"),
    out(""),
    out("lo: flags=73<UP,LOOPBACK,RUNNING>  mtu 65536"),
    out("        inet 127.0.0.1  netmask 255.0.0.0"),
    out("        inet6 ::1  prefixlen 128  scopeid 0x10<host>"),
    out("        loop  txqueuelen 1000  (Local Loopback)"),
  ],
});

// ── ping ────────────────────────────────────────────
const handlePing: CommandHandler = (args) => {
  const host = args.find((a) => !a.startsWith("-")) || "localhost";
  const ip = host === "localhost" ? "127.0.0.1" : `${93 + Math.floor(Math.random() * 10)}.${Math.floor(Math.random() * 256)}.${Math.floor(Math.random() * 256)}.${Math.floor(Math.random() * 256)}`;

  return {
    output: [out(`PING ${host} (${ip}) 56(84) bytes of data.`)],
    stream: (appendLine) => {
      let seq = 1;
      const interval = setInterval(() => {
        if (seq > 4) {
          clearInterval(interval);
          appendLine(out(""));
          appendLine(out(`--- ${host} ping statistics ---`));
          appendLine(out(`4 packets transmitted, 4 received, 0% packet loss, time 3006ms`));
          appendLine(out(`rtt min/avg/max/mdev = 12.345/23.456/34.567/8.901 ms`));
          return;
        }
        const latency = (12 + Math.random() * 33).toFixed(3);
        appendLine(
          out(`64 bytes from ${host} (${ip}): icmp_seq=${seq} ttl=64 time=${latency} ms`)
        );
        seq++;
      }, 1000);
      return () => clearInterval(interval);
    },
  };
};

// ── history ─────────────────────────────────────────
const handleHistory: CommandHandler = (_args, ctx) => ({
  output: ctx.history.map((cmd, i) =>
    out(`  ${String(i + 1).padStart(4)}  ${cmd}`)
  ),
});

// ── clear ───────────────────────────────────────────
const handleClear: CommandHandler = () => ({ output: [], clear: true });

// ── help ────────────────────────────────────────────
const handleHelp: CommandHandler = () => ({
  output: [
    out("Available commands:", [{ text: "Available commands:", color: "bold" }]),
    out(""),
    out("  ls [dir]          List directory contents"),
    out("  cd [dir]          Change directory"),
    out("  pwd               Print working directory"),
    out("  cat <file>        Display file contents"),
    out("  echo <text>       Display text"),
    out("  whoami            Print current user"),
    out("  hostname          Print hostname"),
    out("  uname [-a]        Print system information"),
    out("  date              Print date/time"),
    out("  uptime            Show uptime"),
    out("  ps [aux]          List processes"),
    out("  df [-h]           Show disk usage"),
    out("  free [-h|-m]      Show memory usage"),
    out("  ifconfig          Show network interfaces"),
    out("  ping <host>       Ping a host"),
    out("  head/tail <file>  Show first/last lines"),
    out("  grep <pat> <file> Search file contents"),
    out("  wc <file>         Count lines/words/chars"),
    out("  id                Print user/group IDs"),
    out("  env               Show environment variables"),
    out("  export K=V        Set environment variable"),
    out("  which <cmd>       Locate a command"),
    out("  history           Show command history"),
    out("  clear             Clear terminal"),
    out("  exit              Disconnect session"),
    out("  help              Show this message"),
  ],
});

// ── head / tail ─────────────────────────────────────
const handleHead: CommandHandler = (args, ctx) => {
  let n = 10;
  const nIdx = args.indexOf("-n");
  if (nIdx !== -1 && args[nIdx + 1]) n = parseInt(args[nIdx + 1]) || 10;
  const fileArg = args.find((a) => !a.startsWith("-") && !(nIdx !== -1 && args[nIdx + 1] === a));
  if (!fileArg) return { output: [err("head: missing operand")] };
  const absPath = resolvePath(ctx.cwd, fileArg, ctx.username);
  const node = getNode(ctx.fs, absPath);
  if (!node) return { output: [err(`head: cannot open '${fileArg}': No such file or directory`)] };
  if (node.type === "directory") return { output: [err(`head: error reading '${fileArg}': Is a directory`)] };
  const allLines = (node.content || "").split("\n");
  return { output: allLines.slice(0, n).map((l) => out(l)) };
};

const handleTail: CommandHandler = (args, ctx) => {
  let n = 10;
  const nIdx = args.indexOf("-n");
  if (nIdx !== -1 && args[nIdx + 1]) n = parseInt(args[nIdx + 1]) || 10;
  const fileArg = args.find((a) => !a.startsWith("-") && !(nIdx !== -1 && args[nIdx + 1] === a));
  if (!fileArg) return { output: [err("tail: missing operand")] };
  const absPath = resolvePath(ctx.cwd, fileArg, ctx.username);
  const node = getNode(ctx.fs, absPath);
  if (!node) return { output: [err(`tail: cannot open '${fileArg}': No such file or directory`)] };
  if (node.type === "directory") return { output: [err(`tail: error reading '${fileArg}': Is a directory`)] };
  const allLines = (node.content || "").split("\n");
  return { output: allLines.slice(-n).map((l) => out(l)) };
};

// ── grep ────────────────────────────────────────────
const handleGrep: CommandHandler = (args, ctx) => {
  if (args.length < 2) return { output: [err("Usage: grep PATTERN FILE")] };
  const pattern = args[0];
  const fileArg = args[1];
  const absPath = resolvePath(ctx.cwd, fileArg, ctx.username);
  const node = getNode(ctx.fs, absPath);
  if (!node) return { output: [err(`grep: ${fileArg}: No such file or directory`)] };
  if (!node.content) return { output: [] };

  const lines = node.content.split("\n");
  const results: TerminalLine[] = [];
  for (const line of lines) {
    if (line.includes(pattern)) {
      const idx = line.indexOf(pattern);
      results.push(
        out(line, [
          { text: line.slice(0, idx) },
          { text: pattern, color: "red" },
          { text: line.slice(idx + pattern.length) },
        ])
      );
    }
  }
  return { output: results };
};

// ── wc ──────────────────────────────────────────────
const handleWc: CommandHandler = (args, ctx) => {
  if (args.length === 0) return { output: [err("wc: missing operand")] };
  const results: TerminalLine[] = [];
  for (const fileArg of args) {
    const absPath = resolvePath(ctx.cwd, fileArg, ctx.username);
    const node = getNode(ctx.fs, absPath);
    if (!node) { results.push(err(`wc: ${fileArg}: No such file or directory`)); continue; }
    const content = node.content || "";
    const lines = content.split("\n").length;
    const words = content.split(/\s+/).filter(Boolean).length;
    const chars = content.length;
    results.push(out(`  ${String(lines).padStart(6)} ${String(words).padStart(6)} ${String(chars).padStart(6)} ${fileArg}`));
  }
  return { output: results };
};

// ── env / export ────────────────────────────────────
const handleEnv: CommandHandler = (_args, ctx) => ({
  output: Object.entries(ctx.env).map(([k, v]) => out(`${k}=${v}`)),
});

const handleExport: CommandHandler = (args, ctx) => {
  const newEnv = { ...ctx.env };
  for (const arg of args) {
    const eqIdx = arg.indexOf("=");
    if (eqIdx === -1) continue;
    newEnv[arg.slice(0, eqIdx)] = arg.slice(eqIdx + 1);
  }
  return { output: [], newEnv };
};

// ── id ──────────────────────────────────────────────
const handleId: CommandHandler = (_args, ctx) => ({
  output: [out(`uid=1000(${ctx.username}) gid=1000(${ctx.username}) groups=1000(${ctx.username}),27(sudo)`)],
});

// ── which ───────────────────────────────────────────
const handleWhich: CommandHandler = (args) => {
  if (args.length === 0) return { output: [] };
  const known = new Set(Object.keys(commandRegistry));
  const cmd = args[0];
  if (known.has(cmd)) return { output: [out(`/usr/bin/${cmd}`)] };
  return { output: [err(`which: no ${cmd} in (/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin)`)] };
};

// ── exit ────────────────────────────────────────────
const handleExit: CommandHandler = () => ({
  output: [ln("system", "Connection to host closed.")],
  disconnect: true,
});

// ── mkdir / touch / rm (simulated) ──────────────────
const handleMkdir: CommandHandler = (args) => {
  if (args.length === 0) return { output: [err("mkdir: missing operand")] };
  return { output: [ln("system", `mkdir: created directory '${args[0]}' (simulated)`)] };
};

const handleTouch: CommandHandler = (args) => {
  if (args.length === 0) return { output: [err("touch: missing operand")] };
  return { output: [] };
};

const handleRm: CommandHandler = (args) => {
  if (args.length === 0) return { output: [err("rm: missing operand")] };
  return { output: [ln("system", `rm: removed '${args[args.length - 1]}' (simulated)`)] };
};

// ── man ─────────────────────────────────────────────
const handleMan: CommandHandler = (args) => {
  if (args.length === 0) return { output: [err("What manual page do you want?")] };
  return { output: [err(`No manual entry for ${args[0]}`)] };
};

// ── ssh ─────────────────────────────────────────────
const handleSsh: CommandHandler = () => ({
  output: [err("ssh: connect to host: Connection refused (nested SSH not supported)")],
});

// ═══════════════════════════════════ Registry ═══════
const commandRegistry: Record<string, CommandHandler> = {
  ls: handleLs,
  ll: (a, c) => handleLs(["-la", ...a], c),
  cd: handleCd,
  pwd: handlePwd,
  cat: handleCat,
  echo: handleEcho,
  whoami: handleWhoami,
  hostname: handleHostname,
  uname: handleUname,
  date: handleDate,
  uptime: handleUptime,
  ps: handlePs,
  top: handlePs, // simplified
  df: handleDf,
  free: handleFree,
  ifconfig: handleIfconfig,
  "ip": (args, ctx) => {
    if (args[0] === "addr" || args[0] === "a") return handleIfconfig([], ctx);
    return { output: [err(`ip: '${args[0] || ""}' is not a valid command`)] };
  },
  ping: handlePing,
  history: handleHistory,
  clear: handleClear,
  help: handleHelp,
  head: handleHead,
  tail: handleTail,
  grep: handleGrep,
  wc: handleWc,
  env: handleEnv,
  printenv: handleEnv,
  export: handleExport,
  id: handleId,
  which: handleWhich,
  exit: handleExit,
  logout: handleExit,
  mkdir: handleMkdir,
  touch: handleTouch,
  rm: handleRm,
  man: handleMan,
  ssh: handleSsh,
  sudo: (args, ctx) => {
    const [cmd, ...rest] = args;
    const handler = commandRegistry[cmd];
    if (handler) return handler(rest, ctx);
    return { output: [err(`sudo: ${cmd}: command not found`)] };
  },
};

function parseCommandLine(input: string): string[] {
  const tokens: string[] = [];
  let current = "";
  let inQuote: string | null = null;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inQuote) {
      if (ch === inQuote) { inQuote = null; continue; }
      current += ch;
    } else if (ch === '"' || ch === "'") {
      inQuote = ch;
    } else if (ch === " " || ch === "\t") {
      if (current) { tokens.push(current); current = ""; }
    } else {
      current += ch;
    }
  }
  if (current) tokens.push(current);
  return tokens;
}

export function executeCommand(
  rawInput: string,
  context: CommandContext
): CommandResult {
  const trimmed = rawInput.trim();
  if (!trimmed) return { output: [] };

  // Handle && and || by just taking the first command
  const effective = trimmed.split(/\s*&&\s*|\s*\|\|\s*/)[0];
  // Handle pipes by just taking the first command
  const pipeClean = effective.split(/\s*\|\s*/)[0];

  const parts = parseCommandLine(pipeClean);
  if (parts.length === 0) return { output: [] };

  const [cmd, ...args] = parts;
  const handler = commandRegistry[cmd];
  if (!handler) {
    return { output: [err(`-bash: ${cmd}: command not found`)] };
  }
  return handler(args, context);
}
