import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";

const contentSecurityPolicy = (landing = false) => [
    "default-src 'self'",
    "script-src 'self' 'unsafe-eval' 'unsafe-inline'" + (landing ? " https://*.clarity.ms" : ""),
    "worker-src 'self' blob:",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "img-src 'self' blob: data: https://api.chefu.co.za https://files.chefu.co.za https://res.cloudinary.com https://cdn.pixabay.com https://img.freepik.com" + (landing ? " https://*.clarity.ms https://c.bing.com" : ""),
    "font-src 'self' https://fonts.gstatic.com data:",
    "connect-src 'self' https://api.chefu.co.za https://files.chefu.co.za https://*.sentry.io" + (landing ? " https://*.clarity.ms https://c.bing.com" : ""),
    "media-src 'self' blob: https://api.chefu.co.za https://files.chefu.co.za",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
].join("; ");

const nextConfig: NextConfig = {
    // Keep verification builds separate from a running development server.
    distDir: process.env.CLOUDENCE_BUILD_DIR || ".next",
    compress: true,
    poweredByHeader: false,
    experimental: {
        optimizePackageImports: ["lucide-react", "@radix-ui/react-icons", "recharts"],
        serverActions: {
            bodySizeLimit: "5MB", // File bytes go directly to the API; actions handle metadata only.
        },
    },

    images: {
        remotePatterns: [
            {
                protocol: "https",
                hostname: "cdn.pixabay.com",
            },
            {
                protocol: "https",
                hostname: "img.freepik.com",
            },
            {
                protocol: "https",
                hostname: "res.cloudinary.com",
            },
            {
                protocol: "https",
                hostname: "files.chefu.co.za",
            },
        ],
    },
    async headers() {
        return [
            ...[
                "/dashboard",
                "/documents",
                "/images",
                "/media",
                "/others",
                "/account",
                "/pricing",
                "/shared-access",
                "/notifications",
                "/settings",
                "/storage-health",
                "/trash",
                "/insights",
                "/sign-in",
                "/sign-up",
            ].map((source) => ({
                source,
                headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
            })),
            {
                source: "/(.*)",
                headers: [
                    { key: "X-Content-Type-Options", value: "nosniff" },
                    { key: "X-Frame-Options", value: "DENY" },
                    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
                    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
                    { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
                    {
                        key: "Content-Security-Policy",
                        value: contentSecurityPolicy(),
                    },
                ],
            },
            {
                source: "/",
                headers: [{ key: "Content-Security-Policy", value: contentSecurityPolicy(true) }],
            },
        ];
    },
};

export default withSentryConfig(nextConfig, {
    // For all available options, see:
    // https://www.npmjs.com/package/@sentry/webpack-plugin#options

    org: "chefu-technologies",

    project: "cloudence",

    // Only print logs for uploading source maps in CI
    silent: !process.env.CI,

    // For all available options, see:
    // https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/

    // Upload a larger set of source maps for prettier stack traces (increases build time)
    widenClientFileUpload: true,

    // Route browser requests to Sentry through a Next.js rewrite to circumvent ad-blockers.
    // This can increase your server load as well as your hosting bill.
    // Note: Check that the configured route will not match with your Next.js middleware, otherwise reporting of client-
    // side errors will fail.
    tunnelRoute: "/monitoring",

    webpack: {
        // Enables automatic instrumentation of Vercel Cron Monitors. (Does not yet work with App Router route handlers.)
        // See the following for more information:
        // https://docs.sentry.io/product/crons/
        // https://vercel.com/docs/cron-jobs
        automaticVercelMonitors: true,

        // Tree-shaking options for reducing bundle size
        treeshake: {
            // Automatically tree-shake Sentry logger statements to reduce bundle size
            removeDebugLogging: true,
        },
    },
});
