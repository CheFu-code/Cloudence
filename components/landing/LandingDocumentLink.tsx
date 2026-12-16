import type { ComponentProps } from "react";

// Leaving the public homepage must end its document, including Clarity.
// Do not replace these links with Next.js client-side navigation.
export function LandingDocumentLink(props: ComponentProps<"a">) {
  return <a {...props} />;
}
