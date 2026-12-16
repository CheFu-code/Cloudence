import {
  readWorkspaceFiles,
  readWorkspaceDashboard,
  readSharedWithMe,
  readSharedByMe,
} from "@/lib/actions/workspace.actions";
import {
  readBookmarks,
  readStarredFiles,
} from "@/lib/actions/bookmark.actions";

export const dynamic = "force-dynamic";
const headers = {
  "Cache-Control": "private, no-store",
  Vary: "Cookie",
  "X-Content-Type-Options": "nosniff",
};
const sections = ["documents", "images", "media", "others"];
const types = ["document", "image", "video", "audio", "other"];

function isFileTypes(value: unknown): value is FileType[] {
  return (
    Array.isArray(value) &&
    value.length <= 5 &&
    value.every((type) => typeof type === "string" && types.includes(type))
  );
}

function parseFileQuery(raw: string): GetFilesProps {
  if (raw.length > 4096) throw new Error("Invalid file query.");
  const value: unknown = JSON.parse(raw);
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("Invalid file query.");
  const input = value as Record<string, unknown>;
  if (
    (input.types !== undefined && !isFileTypes(input.types)) ||
    (input.section !== undefined &&
      (typeof input.section !== "string" ||
        !sections.includes(input.section))) ||
    (input.searchText !== undefined &&
      (typeof input.searchText !== "string" ||
        input.searchText.length > 200)) ||
    (input.folderId !== undefined &&
      (typeof input.folderId !== "string" ||
        !/^[a-zA-Z0-9_-]{1,128}$/.test(input.folderId))) ||
    (input.limit !== undefined &&
      (typeof input.limit !== "number" ||
        !Number.isSafeInteger(input.limit) ||
        input.limit < 1 ||
        input.limit > 100)) ||
    (input.offset !== undefined &&
      (typeof input.offset !== "number" ||
        !Number.isSafeInteger(input.offset) ||
        input.offset < 0 ||
        input.offset > 100_000)) ||
    (input.sort !== undefined &&
      (typeof input.sort !== "string" ||
        !/^(\$createdAt|name|size)-(asc|desc)$/.test(input.sort)))
  )
    throw new Error("Invalid file query.");
  // Construct the DTO explicitly; never forward arbitrary JSON fields to readers.
  return {
    types: isFileTypes(input.types) ? input.types : [],
    section: typeof input.section === "string" ? input.section : undefined,
    searchText:
      typeof input.searchText === "string" ? input.searchText : undefined,
    folderId: typeof input.folderId === "string" ? input.folderId : undefined,
    limit: typeof input.limit === "number" ? input.limit : undefined,
    offset: typeof input.offset === "number" ? input.offset : undefined,
    sort: typeof input.sort === "string" ? input.sort : undefined,
  };
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const account = params.get("account") || "";
  const resource = params.get("resource");
  const identifier = (key: string) => {
    const value = params.get(key) || "";
    if (value && !/^[a-zA-Z0-9_-]{1,128}$/.test(value))
      throw new Error("Invalid page.");
    return value;
  };
  if (!account || account.length > 256)
    return Response.json(
      { error: "Invalid account.", status: 400 },
      { status: 400, headers },
    );
  try {
    let result;
    switch (resource) {
      case "dashboard":
        result = await readWorkspaceDashboard(account);
        break;
      case "bookmarks":
        result = await readBookmarks(account);
        break;
      case "files": {
        result = await readWorkspaceFiles(
          account,
          parseFileQuery(params.get("input") || "{}"),
        );
        break;
      }
      case "starred": {
        const offset = Number(params.get("offset") || 0);
        if (!Number.isSafeInteger(offset) || offset < 0 || offset > 500)
          throw new Error("Invalid page.");
        result = await readStarredFiles(account, offset);
        break;
      }
      case "shared-with-me":
        result = await readSharedWithMe(
          account,
          identifier("cursor"),
          identifier("folderCursor"),
          identifier("folderId"),
        );
        break;
      case "shared-by-me": {
        const view = params.get("view") || "files";
        if (view !== "files" && view !== "folders" && view !== "links")
          throw new Error("Invalid sharing view.");
        result = await readSharedByMe(account, view, identifier("cursor"));
        break;
      }
      default:
        throw new Error("Invalid workspace resource.");
    }
    const status = "error" in result ? result.status || 500 : 200;
    return Response.json(result, { status, headers });
  } catch {
    return Response.json(
      { error: "Invalid workspace request.", status: 400 },
      { status: 400, headers },
    );
  }
}
