import { FILE_SIZE_LIMITS } from "@/lib/landing-content";
import styles from "./landing.module.css";

export function StorageBreakdownSection() {
  return (
    <section
      id="storage"
      aria-labelledby="storage-heading"
      className={styles.storageSection}
    >
      <div className="mx-auto grid max-w-7xl gap-10 px-5 sm:px-6 lg:grid-cols-12 lg:gap-16 lg:px-8">
        <div className="lg:col-span-4">
          <h2
            id="storage-heading"
            className="font-poppins text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl"
          >
            A little space.
            <br />
            Or a lot.
          </h2>
          <p className="mt-5 text-base leading-7 text-slate-600">
            Choose the storage plan that fits your files. Your dashboard shows
            how much space your files use across each category.
          </p>
          <p className="mt-4 text-sm leading-7 text-slate-600">
            Individual upload limits vary by file type. Deleted files kept for
            recovery and retained versions continue to use storage until they
            are permanently removed.
          </p>
          <div className={styles.storageMeter} aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
        </div>
        <div className="min-w-0 lg:col-span-8">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <caption className="mb-5 text-left text-base font-semibold text-slate-900">
              Maximum size per file, in MB
            </caption>
            <thead>
              <tr className="border-b border-slate-300 text-slate-600">
                <th scope="col" className="py-3 pr-3 font-medium">
                  File type
                </th>
                <th
                  scope="col"
                  className="px-1 py-3 text-right font-medium sm:px-3"
                >
                  Free
                </th>
                <th
                  scope="col"
                  className="px-1 py-3 text-right font-medium sm:px-3"
                >
                  Pro
                </th>
                <th
                  scope="col"
                  className="py-3 pl-1 text-right font-medium sm:pl-3"
                >
                  Pro Plus
                </th>
              </tr>
            </thead>
            <tbody>
              {FILE_SIZE_LIMITS.map((limit) => (
                <tr key={limit.format} className="border-b border-slate-200">
                  <th
                    scope="row"
                    className="py-4 pr-3 font-medium leading-6 text-slate-800"
                  >
                    {limit.format}
                  </th>
                  <td className="px-1 py-4 text-right tabular-nums text-slate-600 sm:px-3">
                    {limit.free}
                  </td>
                  <td className="px-1 py-4 text-right tabular-nums text-slate-600 sm:px-3">
                    {limit.pro}
                  </td>
                  <td className="py-4 pl-1 text-right font-medium tabular-nums text-teal-800 sm:pl-3">
                    {limit.plus}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
