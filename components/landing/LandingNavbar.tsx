import { navLinks } from "@/constants";
import { getCurrentUser } from "@/lib/actions/user.actions";
import type { LandingUser } from "@/types/landing";
import { ArrowUpRight } from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import styles from "./landing.module.css";
import { LandingDocumentLink } from "./LandingDocumentLink";
import { LandingMobileMenu } from "./LandingMobileMenu";
import { ModeToggle } from "@/components/ModeToggle";

export async function LandingNavbar({
    user: providedUser,
}: { user?: LandingUser | null } = {}) {
    const user =
        providedUser !== undefined ? providedUser : await getCurrentUser();
    return (
        <header className={styles.navbar}>
            <div className={styles.navbarInner}>
                <BrandLogo />
                <nav className={styles.navLinks} aria-label="Main navigation">
                    {navLinks.map((link) => (
                        <a key={link.name} href={link.href}>
                            {link.name}
                        </a>
                    ))}
                </nav>
                <div className={styles.navActions}>
                    <div className={styles.navTheme}>
                        <ModeToggle />
                    </div>
                    <LandingDocumentLink
                        href={user ? "/dashboard" : "/sign-in"}
                    >
                        {user ? "My workspace" : "Sign in"}
                    </LandingDocumentLink>
                    
                    <LandingDocumentLink
                        href={user ? "/dashboard" : "/sign-up"}
                        className={styles.navButton}
                    >
                        {user ? "Open workspace" : "Get started free"}
                        <ArrowUpRight size={15} aria-hidden="true" />
                    </LandingDocumentLink>
                </div>
            </div>
            <LandingMobileMenu>
                <div className="flex items-center justify-between px-3 text-xs text-slate-500">
                    <span>Appearance</span>
                    <ModeToggle />
                </div>
                <nav
                    className="flex flex-col gap-2"
                    aria-label="Mobile navigation"
                >
                    {navLinks.map((link) => (
                        <a
                            key={link.name}
                            href={link.href}
                            className="rounded-md p-3 text-sm text-slate-700 hover:bg-slate-50"
                        >
                            {link.name}
                        </a>
                    ))}
                    <LandingDocumentLink
                        href={user ? "/dashboard" : "/sign-in"}
                        className="p-3 text-sm font-medium"
                    >
                        {user ? "My workspace" : "Sign in"}
                    </LandingDocumentLink>
                </nav>
            </LandingMobileMenu>
        </header>
    );
}
