import { LandingDocumentLink } from "@/components/landing/LandingDocumentLink";
import { WorkspaceLink } from "./WorkspaceLink";

const PLAY_STORE_URL =
    "https://play.google.com/store/apps/details?id=za.co.chefu.cloudence";

const plans = [
    {
        id: "free",
        name: "Free",
        storage: "2 GB",
        description: "For getting started with secure file storage.",
        features: ["2 GB secure storage", "50 MB maximum file size"],
    },
    {
        id: "50gb",
        name: "Cloudence Pro",
        storage: "50 GB",
        description: "More space and recovery for your everyday files.",
        features: [
            "100 MB maximum file size",
            "7-day deleted-file recovery",
            "Search inside images, screenshots, and scanned PDFs",
            "AI background removal",
        ],
    },
    {
        id: "100gb",
        name: "Cloudence Pro Plus",
        storage: "100 GB",
        description: "More capacity and advanced storage tools.",
        features: [
            "250 MB maximum file size",
            "30-day deleted-file recovery",
            "Last 5 file versions",
            "Password-protected links",
            "Batch background removal",
            "Detailed storage insights",
        ],
    },
] as const;

export default function PricingPlans({
    currentPlan,
    sectionId,
    isAuthenticated = false,
    useDocumentNavigation = false,
}: {
    currentPlan?: string;
    sectionId?: string;
    isAuthenticated?: boolean;
    useDocumentNavigation?: boolean;
}) {
    const PlanLink = useDocumentNavigation ? LandingDocumentLink : WorkspaceLink;
    return (
        <section
            id={sectionId}
            className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8"
        >
            <div className="mx-auto mb-10 max-w-3xl text-center">
                <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                    Choose the space you need
                </h2>
            </div>
            <p
                role="note"
                className="mx-auto mb-6 max-w-3xl rounded-xl border border-amber-200 bg-amber-50 p-3 text-center text-sm leading-6 text-amber-950"
            >
                You must use the{" "}
                <a
                    href={PLAY_STORE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold underline underline-offset-2 hover:text-teal-800"
                >
                    Cloudence Android
                </a>{" "}
                to subscribe, renew, or cancel. Subscriptions are not available
                on the website or iOS.
            </p>
            <div className="grid gap-5 lg:grid-cols-3">
                {plans.map((plan) => {
                    const current = currentPlan === plan.id;
                    return (
                        <article
                            key={plan.id}
                            className={`flex flex-col rounded-2xl border bg-white p-6 shadow-sm ${
                                current
                                    ? "border-teal-600 ring-2 ring-teal-100"
                                    : "border-slate-200"
                            }`}
                        >
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <h2 className="text-xl font-bold text-slate-900">
                                        {plan.name}
                                    </h2>
                                    <p className="mt-1 text-sm text-slate-600">
                                        {plan.description}
                                    </p>
                                </div>
                                {current && (
                                    <span className="whitespace-nowrap rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-800">
                                        Current plan
                                    </span>
                                )}
                            </div>
                            <p className="mt-6 text-3xl font-bold text-slate-900">
                                {plan.storage}
                                <span className="ml-2 text-sm font-medium text-slate-500">
                                    storage
                                </span>
                            </p>
                            <ul className="mb-6 mt-6 space-y-3 border-t border-slate-100 pt-5 text-sm text-slate-700">
                                {plan.features.map((feature) => (
                                    <li key={feature} className="flex gap-2">
                                        <span
                                            aria-hidden="true"
                                            className="font-bold text-teal-700"
                                        >
                                            ✓
                                        </span>
                                        <span>{feature}</span>
                                    </li>
                                ))}
                            </ul>
                            {plan.id === "free" && isAuthenticated ? (
                                <PlanLink
                                    href="/dashboard"
                                    className="mt-auto inline-flex min-h-11 items-center justify-center rounded-lg border border-teal-700 px-4 text-sm font-semibold text-teal-800 hover:bg-teal-50"
                                >
                                    Open your workspace
                                </PlanLink>
                            ) : plan.id === "free" ? (
                                <PlanLink
                                    href="/sign-up"
                                    className="mt-auto inline-flex min-h-11 items-center justify-center rounded-lg border border-teal-700 px-4 text-sm font-semibold text-teal-800 hover:bg-teal-50"
                                >
                                    Get started free
                                </PlanLink>
                            ) : (
                                <a
                                    href={PLAY_STORE_URL}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="mt-auto inline-flex min-h-11 items-center justify-center rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800"
                                >
                                    {current
                                        ? "Manage plan"
                                        : "Get on Google Play"}
                                </a>
                            )}
                        </article>
                    );
                })}
            </div>
        </section>
    );
}
