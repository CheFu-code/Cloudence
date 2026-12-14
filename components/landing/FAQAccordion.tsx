import { ChevronDown } from "lucide-react";
import { FAQS } from "@/lib/landing-content";
import styles from "./landing.module.css";

export function FAQAccordion() {
  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className={styles.faqSection}
    >
      <div className="mx-auto grid max-w-7xl gap-8 px-5 sm:px-6 lg:grid-cols-12 lg:gap-20 lg:px-8">
        <div className="lg:col-span-4">
          <h2
            id="faq-heading"
            className="font-poppins text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl"
          >
            A few things worth knowing.
          </h2>
          <p className="mt-5 max-w-sm text-base leading-7 text-slate-600">
            Accounts, storage, sharing, and what to expect when you get started.
          </p>
        </div>
        <div className="min-w-0 border-t border-slate-200 lg:col-span-8">
          {FAQS.map((faq, index) => (
            <details
              key={faq.q}
              open={index === 0}
              className="group border-b border-slate-200"
            >
              <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-5 py-5 text-left text-base font-medium leading-7 text-slate-900 transition-colors hover:text-teal-800 [&::-webkit-details-marker]:hidden">
                <span>{faq.q}</span>
                <ChevronDown
                  aria-hidden="true"
                  className="size-5 shrink-0 text-teal-700 transition-transform group-open:rotate-180 motion-reduce:transition-none"
                />
              </summary>
              <p className="max-w-2xl pb-6 pr-5 text-sm leading-7 text-slate-600">
                {faq.a}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
