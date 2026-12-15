/* eslint-disable no-unused-vars */

declare type FileType = "document" | "image" | "video" | "audio" | "other";

declare interface ActionType {
  label: string;
  icon: string;
  value: string;
}

declare interface SearchParamProps {
  params?: Promise<SegmentParams>;
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
}

declare interface GetFilesProps {
  types: FileType[];
  searchText?: string;
  sort?: string;
  limit?: number;
  section?: string;
  folderId?: string;
  offset?: number;
}
declare interface RenameFileProps {
  fileId: string;
  name: string;
  extension: string;
  path: string;
}
declare interface UpdateFileUsersProps {
  fileId: string;
  emails?: string[];
  addEmails?: string[];
  removeEmails?: string[];
  path: string;
  shareExpiresAt?: string;
}
declare interface DeleteFileProps {
  fileId: string;
  path: string;
}

declare interface FileUploaderProps {
  className?: string;
}

declare interface MobileNavigationProps {
  ownerId: string;
  accountId: string;
  fullName: string;
  avatar: string;
  email: string;
}
declare interface SidebarProps {
  fullName: string;
  avatar: string;
  email: string;
}

declare interface ThumbnailProps {
  type: string;
  extension: string;
  url: string;
  className?: string;
  imageClassName?: string;
}

declare interface CloudenceFile {
  hasProtectedLinks?: boolean;
  shareExpiresAtByUser?: Record<string, string | null>;
  pending?: boolean;
  folderId?: string | null;
  isOwner: boolean;
  $id: string;
  $createdAt: string;
  $updatedAt: string;
  name: string;
  type: FileType;
  extension: string;
  url: string;
  size: number;
  owner: { id: string; fullName: string; email: string };
  users: string[];
  shareExpiresAt?: string;
}

declare interface ShareInputProps {
  file: CloudenceFile;
  onInputChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemove: (email: string) => void;
}

declare interface CloudenceFolder {
  sharedWith?: string[];
  color?: string;
  pending?: boolean;
  id: string;
  name: string;
  section: "documents" | "images" | "media" | "others";
  createdAt: string;
}

declare interface SharedCloudenceFolder {
  id: string;
  name: string;
  section: CloudenceFolder["section"];
  createdAt: string;
  color?: string;
  ownerId: string;
  readOnly: true;
}
