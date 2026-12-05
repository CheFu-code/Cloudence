import Link from "next/link";

const protections = [
  {
    title: "Your account controls access",
    description:
      "Sign in through your account. Cloudence checks permissions on the server before allowing access to private files and shared content.",
  },
  {
    title: "Checks before a file is stored",
    description:
      "Uploads are scanned for malware and checked for disguised executable files and exposed credentials, such as private keys. SVG uploads are sanitised to remove unsafe content.",
  },
  {
    title: "Less hidden information in photos",
    description:
      "Supported photo uploads are processed to remove embedded metadata, including EXIF location tags. Details visible within the image itself remain part of the photo.",
  },
  {
    title: "Sharing you can change",
    description:
      "Review recipients, set access expiry dates, and revoke sharing when you need to. Pro Plus adds password-protected links with expiry dates and download limits.",
  },
];

export function SecurityArchitecture() {
  return (
    <section
      id="security"
      aria-labelledby="security-heading"
      className="bg-slate-900 py-16 text-white sm:py-24"
    >
      <div className="mx-auto grid max-w-7xl gap-10 px-5 sm:px-6 lg:grid-cols-12 lg:gap-20 lg:px-8">
        <div className="lg:col-span-5">
          <h2
            id="security-heading"
            className="max-w-md font-poppins text-3xl font-semibold leading-tight tracking-tight sm:text-4xl"
          >
            Your files deserve clear boundaries.
          </h2>
          <p className="mt-5 max-w-md text-base leading-8 text-slate-300">
            From the files you add to the people you invite, Cloudence gives you
            practical controls over your workspace.
          </p>
          <Link
            href="/privacy"
            className="mt-7 inline-flex min-h-11 items-center text-sm font-medium text-teal-200 underline underline-offset-4 hover:text-white"
          >
            Read our privacy policy
          </Link>
        </div>
        <div className="lg:col-span-7">
          {protections.map((protection) => (
            <article
              key={protection.title}
              className="border-t border-slate-700 py-6 first:pt-6 last:pb-0"
            >
              <h3 className="font-poppins text-lg font-medium text-white">
                {protection.title}
              </h3>
              <p className="mt-2 max-w-xl text-sm leading-7 text-slate-300">
                {protection.description}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
