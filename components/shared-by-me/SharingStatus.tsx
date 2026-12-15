import { cn } from "@/lib/utils";
import type { LinkStatus } from "@/lib/shared-by-me";

const labels: Record<LinkStatus, string> = {
  active: "Active", expired: "Expired", revoked: "Revoked", "limit-reached": "Limit reached", unavailable: "File unavailable", "plan-inactive": "Pro Plus inactive",
};
export function SharingStatus({ status }: { status: LinkStatus }) {
  return <span className={cn("inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium", status === "active" ? "bg-teal-50 text-teal-800" : status === "revoked" || status === "expired" ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-800")}>{labels[status]}</span>;
}
