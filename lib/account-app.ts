const ACCOUNT_APP_URL =
  process.env.NEXT_PUBLIC_ACCOUNT_APP_URL || "https://myaccount.chefu.co.za";

export const accountProfileUrl = (() => {
  const url = new URL("/", ACCOUNT_APP_URL);
  url.searchParams.set("utm_source", "cloudence.chefu.co.za");
  url.searchParams.set("utm_medium", "web_app");
  url.searchParams.set("utm_campaign", "account_navigation");
  url.searchParams.set("utm_content", "sidebar_profile");
  url.searchParams.set("utm_term", "manage_account");
  return url.toString();
})();

export function accountAppUrl(
  path: "/" | "/login" | "/register" | "/logout",
  params: Record<string, string | undefined> = {},
) {
  const url = new URL(path, ACCOUNT_APP_URL);

  for (const [key, value] of Object.entries(params)) {
    if (value) url.searchParams.set(key, value);
  }

  return url.toString();
}