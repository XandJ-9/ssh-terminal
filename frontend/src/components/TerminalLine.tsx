import type { TerminalLine as TLine } from "@/lib/types";

const colorMap: Record<string, string> = {
  green: "text-emerald-400",
  red: "text-red-400",
  yellow: "text-amber-400",
  blue: "text-blue-400 font-bold",
  cyan: "text-cyan-400",
  magenta: "text-purple-400",
  dimmed: "text-zinc-500",
  white: "text-zinc-200",
  bold: "text-white font-bold",
};

const typeColorMap: Record<string, string> = {
  input: "text-zinc-200",
  output: "text-zinc-300",
  error: "text-red-400",
  system: "text-amber-400 italic",
  banner: "text-cyan-400",
};

export function TerminalLine({ line }: { line: TLine }) {
  if (line.segments && line.segments.length > 0) {
    return (
      <div className="leading-6 whitespace-pre-wrap break-all">
        {line.segments.map((seg, i) => (
          <span key={i} className={seg.color ? colorMap[seg.color] || "text-zinc-300" : "text-zinc-300"}>
            {seg.text}
          </span>
        ))}
      </div>
    );
  }

  return (
    <div className={`leading-6 whitespace-pre-wrap break-all ${typeColorMap[line.type] || "text-zinc-300"}`}>
      {line.content}
    </div>
  );
}
