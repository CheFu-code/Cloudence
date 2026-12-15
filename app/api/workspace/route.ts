import { readWorkspaceFiles, readWorkspaceDashboard, readSharedWithMe, readSharedByMe } from "@/lib/actions/workspace.actions";
import { readBookmarks, readStarredFiles } from "@/lib/actions/bookmark.actions";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", Vary: "Cookie", "X-Content-Type-Options": "nosniff" };
const sections = ["documents", "images", "media", "others"];
const types = ["document", "image", "video", "audio", "other"];

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const account = params.get("account") || "";
  const resource = params.get("resource");
  const identifier = (key: string) => {
    const value = params.get(key) || "";
    if (value && !/^[a-zA-Z0-9_-]{1,128}$/.test(value)) throw new Error("Invalid page.");
    return value;
  };
  if (!account || account.length > 256) return Response.json({ error: "Invalid account.", status: 400 }, { status: 400, headers });
  try {
    let result;
    switch (resource) {
      case "dashboard": result = await readWorkspaceDashboard(account); break;
      case "bookmarks": result = await readBookmarks(account); break;
      case "files": {
        const raw = params.get("input") || "{}";
        if (raw.length > 4096) throw new Error("Invalid file query.");
        const input = JSON.parse(raw) as GetFilesProps;
        if (!input || typeof input !== "object" || Array.isArray(input) ||
          (input.types !== undefined && (!Array.isArray(input.types) || input.types.length > 5 || input.types.some(type => !types.includes(type)))) ||
          (input.section !== undefined && !sections.includes(input.section)) ||
          (input.searchText !== undefined && (typeof input.searchText !== "string" || input.searchText.length > 200)) ||
          (input.folderId !== undefined && (typeof input.folderId !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(input.folderId))) ||
          (input.limit !== undefined && (!Number.isSafeInteger(input.limit) || input.limit < 1 || input.limit > 100)) ||
          (input.offset !== undefined && (!Number.isSafeInteger(input.offset) || input.offset < 0 || input.offset > 100_000)) ||
          (input.sort !== undefined && (typeof input.sort !== "string" || !/^(\$createdAt|name|size)-(asc|desc)$/.test(input.sort)))) throw new Error("Invalid file query.");
        result = await readWorkspaceFiles(account, {
          types: input.types, section: input.section, searchText: input.searchText,
          folderId: input.folderId, limit: input.limit, offset: input.offset, sort: input.sort,
        });
        break;
      }
      case "starred": {
        const offset = Number(params.get("offset") || 0);
        if (!Number.isSafeInteger(offset) || offset < 0 || offset > 500) throw new Error("Invalid page.");
        result = await readStarredFiles(account, offset); break;
      }
      case "shared-with-me": result = await readSharedWithMe(account, identifier("cursor"), identifier("folderCursor"), identifier("folderId")); break;
      case "shared-by-me": {
        const view = params.get("view") || "files";
        if (view !== "files" && view !== "folders" && view !== "links") throw new Error("Invalid sharing view.");
        result = await readSharedByMe(account, view, identifier("cursor")); break;
      }
      default: throw new Error("Invalid workspace resource.");
    }
    const status = "error" in result ? result.status || 500 : 200;
    return Response.json(result, { status, headers });
  } catch {
    return Response.json({ error: "Invalid workspace request.", status: 400 }, { status: 400, headers });
  }
}
