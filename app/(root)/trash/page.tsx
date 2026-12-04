import TrashList from "@/components/TrashList";
import { getTrash } from "@/lib/actions/library.actions";
import { getCurrentUser } from "@/lib/actions/user.actions";
import { redirect } from "next/navigation";

export default async function TrashPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  const result = await getTrash();
  return (
    <div className="page-container">
      <section className="w-full">
        <h1 className="h1">Deleted files</h1>
        <p className="mt-2 text-sm text-light-200">
          Restore files before their recovery period ends or permanently delete
          them now.
        </p>
      </section>
      <TrashList initialFiles={result.files} initialCursor={result.nextCursor} />
    </div>
  );
}
