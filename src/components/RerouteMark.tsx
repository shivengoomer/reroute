import { cn } from "@/frontend/utils";

export function RerouteMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("grid size-8 shrink-0 place-items-center rounded-[10px] bg-[#25231f]", className)}
    >
      <svg viewBox="0 0 32 32" className="size-5" fill="none">
        <path d="M6 22C11 22 11.5 10 17.5 10H24" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M21 7L25 10L21 13" stroke="#78d7d5" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="7" cy="22" r="2.4" fill="#e4b55e" />
      </svg>
    </span>
  );
}
