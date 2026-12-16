import { WorkspaceLink } from "@/components/WorkspaceLink";
import { getStorageInsights } from "@/lib/actions/library.actions";
import { convertFileSize } from "@/lib/utils";
import { getCurrentUser } from "@/lib/actions/user.actions";
import { redirect } from "next/navigation";
import { getWorkspaceEntitlement } from "@/lib/server-workspace-entitlement";
import { workspaceFeatures } from "@/lib/plan-features";

function isForbidden(error: unknown) {
  return typeof error === "object" && error !== null && "status" in error && error.status === 403;
}

export default async function InsightsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  if (!workspaceFeatures(await getWorkspaceEntitlement()).advancedInsights) redirect("/settings");
  let report;
  try {
    report = await getStorageInsights();
  } catch (error) {
    if (!isForbidden(error)) throw error;
    return (
      <div className="page-container">
        <section className="w-full rounded-2xl border border-teal-100 bg-white p-6">
          <h1 className="h1">Storage insights</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">
            Detailed storage insights are included with Pro Plus. Review the
            available plan in Google Play to see local pricing.
          </p>
          <a
            href="https://play.google.com/store/apps/details?id=za.co.chefu.cloudence"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 inline-flex rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white"
          >
            View Pro Plus in Google Play
          </a>
        </section>
      </div>
    );
  }

  return (
    <div className="page-container">
      <section className="w-full">
        <h1 className="h1">Storage insights</h1>
        <p className="mt-2 text-sm text-light-200">
          Pro Plus · Breakdown and suggestions based on files you own.
        </p>
      </section>
      {report.stale && <p className="w-full rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Showing the previous report while the latest report is prepared. Refresh shortly.</p>}
      {report.truncated && <p className="w-full rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Partial report: the first 5,000 file records were scanned. Account quota remains authoritative.</p>}
      <section className="grid w-full gap-3 sm:grid-cols-2">
        {[
          ["Current files", report.activeBytes],
          ["Deleted files", report.trashBytes],
          ["Version history", report.versionBytes],
          ["New in the last 30 days", report.recentUploadBytes],
        ].map(([label, bytes]) => (
          <article key={String(label)} className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-sm text-slate-600">{label}</p>
            <p className="mt-1 text-xl font-bold text-slate-900">{convertFileSize(Number(bytes))}</p>
          </article>
        ))}
      </section>
      <section className="grid w-full gap-5 lg:grid-cols-2">
        <article className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-semibold text-slate-900">By file type</h2>
          <ul className="mt-3 space-y-3">
            {report.categories.map((item) => (
              <li key={item.type} className="flex justify-between gap-4 text-sm">
                <span className="capitalize text-slate-700">{item.type} · {item.count} files</span>
                <span className="font-medium text-slate-900">{convertFileSize(item.bytes)}</span>
              </li>
            ))}
          </ul>
        </article>
        <article className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-semibold text-slate-900">Cleanup suggestions</h2>
          {report.suggestions.length ? (
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-slate-700">
              {report.suggestions.map((suggestion) => <li key={suggestion}>{suggestion}</li>)}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-slate-600">No retained storage to review right now.</p>
          )}
          <div className="mt-4 flex flex-wrap gap-3 text-sm font-semibold">
            <WorkspaceLink href="/trash" className="text-teal-800 underline">Deleted files</WorkspaceLink>
            <WorkspaceLink href="/documents" className="text-teal-800 underline">Review file versions</WorkspaceLink>
          </div>
        </article>
      </section>
      <section className="w-full rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold text-slate-900">Largest files</h2>
        {report.largestFiles.length ? (
          <ul className="mt-3 divide-y divide-slate-100">
            {report.largestFiles.map((file) => (
              <li key={file.id} className="flex justify-between gap-4 py-3 text-sm">
                <span className="truncate text-slate-700">{file.name}</span>
                <span className="shrink-0 font-medium text-slate-900">{convertFileSize(file.size)}</span>
              </li>
            ))}
          </ul>
        ) : <p className="mt-3 text-sm text-slate-600">No files to report.</p>}
        <p className="mt-3 text-xs text-slate-500">Updated {new Date(report.scannedAt).toLocaleString()}.</p>
      </section>
    </div>
  );
}
