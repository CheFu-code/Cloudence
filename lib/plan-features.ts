export type WorkspaceEntitlement = {
  plan?: string;
  expiresAt?: string | null;
} | null;

export function workspaceFeatures(entitlement: WorkspaceEntitlement, now = Date.now()) {
  const active = Boolean(entitlement?.expiresAt && Date.parse(entitlement.expiresAt) > now);
  const pro = active && (entitlement?.plan === "50gb" || entitlement?.plan === "100gb");
  const plus = active && entitlement?.plan === "100gb";
  const uploadPlan: 'free' | '50gb' | '100gb' | null = entitlement === null ? null : plus ? '100gb' : pro ? '50gb' : 'free';
  return { recovery: pro, contentSearch: pro, versionHistory: plus, protectedLinks: plus, advancedInsights: plus, uploadPlan };
}
