import { getFiles } from "@/lib/actions/file.actions";
import SharedAccessList from "@/components/SharedAccessList";
import { getCurrentUser } from "@/lib/actions/user.actions";
import { redirect } from "next/navigation";

export default async function SharedAccessPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  const result = await getFiles({ types: [], limit: 100 });
  const files = result.documents.filter(
    (file) => file.isOwner && file.users.length > 0,
  );
  files.sort((left, right) => right.users.length - left.users.length);

  return (
    <div className="page-container">
      <section className="w-full">
        <h1 className="h1">Shared access &amp; team</h1>
        <p className="mt-2 text-sm text-light-200">
          Review your shared files and manage each file&apos;s collaborators.
        </p>
      </section>
      <SharedAccessList files={files} />
    </div>
  );
}
