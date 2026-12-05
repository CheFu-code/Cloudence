import { WorkspaceDemoClient } from "./WorkspaceDemoClient";
export function InteractiveWorkspaceDemo() {
  return (
    <section
      id="interactive-demo"
      aria-labelledby="demo-heading"
      className="border-y border-slate-200 bg-slate-50 py-12 sm:py-16"
    >
      <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
        <div className="mb-8 max-w-3xl sm:mb-10">
          <h2 id="demo-heading" className="font-poppins text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Explore the Cloudence workspace.
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-600 sm:text-base">
            Browse sample files, search, and try a simulated upload. This demo
            uses sample data and does not save your files.
          </p>
        </div>
        <WorkspaceDemoClient />
      </div>
    </section>
  );
}
