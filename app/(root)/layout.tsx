import React from "react";
import Sidebar from "@/components/Sidebar";
import MobileNavigation from "@/components/MobileNavigation";
import Header from "@/components/Header";
import { getCurrentUser } from "@/lib/actions/user.actions";
import { redirect } from "next/navigation";
import { getWorkspaceEntitlement } from "@/lib/server-workspace-entitlement";
import { WorkspacePlanProvider } from "@/components/WorkspacePlanProvider";
import type { Metadata } from "next";
import { WorkspaceCacheProvider } from "@/components/WorkspaceCacheProvider";
import WorkspaceContent from "@/components/WorkspaceContent";
import WorkspaceFileDrop from "@/components/WorkspaceFileDrop";
import { ContentIndexProvider } from "@/components/ContentIndexProvider";
import { BookmarkProvider } from "@/components/BookmarkProvider";
import { FilePreviewProvider } from "@/components/FilePreviewProvider";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
    googleBot: { index: false, follow: false },
  },
};

export const dynamic = "force-dynamic";

const Layout = async ({ children }: { children: React.ReactNode }) => {
  const currentUser = await getCurrentUser();

  if (!currentUser) return redirect("/sign-in");
  const entitlement = await getWorkspaceEntitlement();

  return (
    <WorkspaceCacheProvider accountId={currentUser.$id}>
      <BookmarkProvider key={currentUser.$id}>
        <WorkspacePlanProvider
          entitlement={entitlement}
          initialNow={Date.now()}
        >
          <ContentIndexProvider key={currentUser.$id}>
            <FilePreviewProvider key={currentUser.$id}>
            <WorkspaceFileDrop />
            <div className="workspace-shell flex h-dvh overflow-hidden">
              <a
                href="#main-content"
                className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:text-teal-700 focus:shadow-md"
              >
                Skip to main content
              </a>

              <Sidebar {...currentUser} />

              <section className="flex h-full min-w-0 flex-1 flex-col">
                <MobileNavigation {...currentUser} />
                <Header />
                <main id="main-content" className="main-content" role="main" tabIndex={-1}>
                  <WorkspaceContent>{children}</WorkspaceContent>
                </main>
              </section>
            </div>
            </FilePreviewProvider>
          </ContentIndexProvider>
        </WorkspacePlanProvider>
      </BookmarkProvider>
    </WorkspaceCacheProvider>
  );
};
export default Layout;
