import { PLAY_STORE_URL } from "@/lib/landing-content";

const features = [
  {
    title: "A little structure goes a long way.",
    description:
      "Browse documents, images, media, and other files in their own views. Create folders for your projects and search by file name when you know what you need.",
    detail: "Categories, folders, and search",
  },
  {
    title: "Share the file. Choose the access.",
    description:
      "Invite people by email and manage who can open a file. Set an expiry for their access or remove them when the work is done.",
    detail: "Email sharing with access controls",
  },
  {
    title: "Room to change your mind.",
    description:
      "Recover deleted files for 7 days with Pro or 30 days with Pro Plus. Pro Plus also keeps your last 5 file versions so you can return to an earlier copy.",
    detail: "Recovery and version history depend on your plan",
  },
  {
    title: "Away from your desk, still in reach.",
    description:
      "Open the Android app with the same account to access your workspace on your phone. Your files and storage plan stay with your account.",
    detail: "One account for web and Android",
  },
];

export function FeatureHighlights() {
  return (
    <section
      id="features"
      aria-labelledby="features-heading"
      className="bg-white py-16 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
        <div className="mb-12 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <h2
            id="features-heading"
            className="max-w-xl font-poppins text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl"
          >
            Make space for the way you work.
          </h2>
          <a
            href={PLAY_STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center text-sm font-medium text-teal-800 underline underline-offset-4 hover:text-teal-950"
          >
            Get Cloudence for Android
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </div>
        <div className="grid gap-x-16 sm:grid-cols-2">
          {features.map((feature) => (
            <article
              key={feature.title}
              className="border-t border-slate-200 py-8 sm:py-10"
            >
              <h3 className="font-poppins text-xl font-semibold tracking-tight text-slate-900">
                {feature.title}
              </h3>
              <p className="mt-3 max-w-xl text-base leading-7 text-slate-600">
                {feature.description}
              </p>
              <p className="mt-5 text-sm font-medium text-teal-800">
                {feature.detail}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
