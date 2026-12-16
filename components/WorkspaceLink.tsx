import Link from "next/link";
import type { ComponentProps } from "react";

type Props = Omit<ComponentProps<typeof Link>, "prefetch">;

export function WorkspaceLink(props: Props) {
    return <Link {...props} prefetch={false} />;
}
