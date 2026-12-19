import Link from "next/link";
import { Activity } from "lucide-react";

export function Logo({ light = false, href = "/" }: { light?: boolean; href?: string }) {
  return (
    <Link href={href} className={`logo${light ? " logoLight" : ""}`} aria-label="CivicPulse AI home">
      <span className="logoMark" aria-hidden="true">
        <Activity size={20} strokeWidth={2.7} />
      </span>
      <span className="logoWord">
        CivicPulse <span className="logoAi">AI</span>
      </span>
    </Link>
  );
}
