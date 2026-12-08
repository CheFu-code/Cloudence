// This file configures the initialization of Sentry on the client.
// The added config here will be used whenever a users loads a page in their browser.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";

Sentry.init({
    dsn:
        process.env.NEXT_PUBLIC_SENTRY_DSN ||
        "https://74ce7cd267e95c3e619883c18ff0b4a7@o4512011915296768.ingest.de.sentry.io/4512129507393616",

    // Define how likely traces are sampled. Adjust this value in production, or use tracesSampler for greater control.
    tracesSampleRate: 0.1,

    // Define how likely Replay events are sampled.
    // This sets the sample rate to be 10%. You may want this to be 100% while
    // in development and sample at a lower rate in production
    replaysSessionSampleRate: 0.1,

    // Define how likely Replay events are sampled when an error occurs.
    replaysOnErrorSampleRate: 1.0,

    dataCollection: {
        // To disable sending user data and HTTP bodies, uncomment the lines below. For more info visit:
        // https://docs.sentry.io/platforms/javascript/guides/nextjs/configuration/options/#dataCollection
        // userInfo: false,
        // httpBodies: [],
    },
});

const addReplayIntegration = async () => {
    const { replayIntegration } = await import("@sentry/browser");
    Sentry.addIntegration(
        replayIntegration({
            maskAllText: true,
            maskAllInputs: true,
            blockAllMedia: true,
        }),
    );
};

const startReplayWhenIdle = () => {
    const loadReplay = () => {
        addReplayIntegration().catch((error: unknown) => {
            Sentry.captureException(error);
        });
    };

    if (typeof window.requestIdleCallback === "function") {
        window.requestIdleCallback(loadReplay, { timeout: 3000 });
        return;
    }

    setTimeout(loadReplay, 1000);
};

if (document.readyState === "complete") {
    startReplayWhenIdle();
} else {
    window.addEventListener("load", startReplayWhenIdle, { once: true });
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
