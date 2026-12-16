import type { RiskLevel } from "@workspace/ml-diagnosis";
import { riskTone } from "../tone";

export function RiskBadge({ risk }: { risk: RiskLevel }) {
  const tone = riskTone(risk);
  return (
    <span className={`inline-flex max-w-full items-center whitespace-normal rounded-[9px] px-2 py-1 text-center text-[12px] font-semibold leading-4 ${tone.className}`}>
      {tone.label}
    </span>
  );
}
