import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { DriveClient } from "@/features/drive/drive-client";
import type { Database } from "@/types/database";

type FolderRow = Database["public"]["Tables"]["folders"]["Row"];
type Props = {
  params: Promise<{ folderId?: string[] }>;
  searchParams: Promise<{ q?: string; error?: string }>;
};

const uuidSchema = z.string().uuid();
const searchSchema = z.string().trim().max(120);

function folderPath(folderId: string | null, byId: Map<string, FolderRow>) {
  const names: string[] = [];
  const visited = new Set<string>();
  let id = folderId;
  while (id && !visited.has(id)) {
    visited.add(id);
    const folder = byId.get(id);
    if (!folder) break;
    names.push(folder.name);
    id = folder.parent_folder_id;
  }
  return names.reverse().join(" / ");
}

export default async function DrivePage({ params, searchParams }: Props) {
  const [{ folderId: segments }, query] = await Promise.all([params, searchParams]);
  const folderId = segments?.[0] ?? null;
  if (segments && (segments.length !== 1 || !uuidSchema.safeParse(folderId).success)) notFound();
  const parsedSearch = searchSchema.safeParse(query.q ?? "");
  const search = parsedSearch.success ? parsedSearch.data : "";
  const errors: string[] = [];
  if (!parsedSearch.success) errors.push("Search text must be 120 characters or fewer.");
  if (query.error) errors.push(query.error);

  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) redirect("/login");

  const { data: allFolders, error: foldersError } = await supabase.from("folders").select("*").order("name");
  const folderRows = allFolders ?? [];
  if (foldersError) errors.push(`Folders could not be loaded: ${foldersError.message}`);
  const folderMap = new Map(folderRows.map((folder) => [folder.id, folder]));
  let currentFolder: FolderRow | null = null;
  if (folderId) {
    const { data, error } = await supabase.from("folders").select("*").eq("id", folderId).maybeSingle();
    if (error || !data) notFound();
    currentFolder = data;
  }

  const breadcrumbs: { id: string | null; name: string }[] = [];
  let parentId = currentFolder?.id ?? null;
  while (parentId) {
    const folder = folderMap.get(parentId);
    if (!folder) break;
    breadcrumbs.unshift({ id: folder.id, name: folder.name });
    parentId = folder.parent_folder_id;
  }

  let folderQuery = supabase.from("folders").select("*").order("name");
  let fileQuery = supabase.from("files").select("*").order("name");
  if (search) {
    const term = `%${search}%`;
    folderQuery = folderQuery.ilike("name", term);
    fileQuery = fileQuery.ilike("name", term);
  } else if (folderId) {
    folderQuery = folderQuery.eq("parent_folder_id", folderId);
    fileQuery = fileQuery.eq("folder_id", folderId);
  } else {
    folderQuery = folderQuery.is("parent_folder_id", null);
    fileQuery = fileQuery.is("folder_id", null);
  }

  const [{ data: listedFolders, error: listedFoldersError }, { data: listedFiles, error: listedFilesError }, { data: usage, error: usageError }] = await Promise.all([
    folderQuery,
    fileQuery,
    supabase.rpc("get_storage_usage"),
  ]);
  if (listedFoldersError) errors.push(`Folder list could not be loaded: ${listedFoldersError.message}`);
  if (listedFilesError) errors.push(`File list could not be loaded: ${listedFilesError.message}`);
  if (usageError) errors.push(`Storage usage could not be loaded: ${usageError.message}`);

  const folders = (listedFolders ?? []).map((folder) => ({ ...folder, folderPath: folderPath(folder.parent_folder_id, folderMap) }));
  const files = (listedFiles ?? []).map((file) => ({ ...file, folderPath: folderPath(file.folder_id, folderMap) }));
  return <DriveClient
    email={auth.user.email ?? "Signed in"}
    currentFolderId={folderId}
    currentFolderName={currentFolder?.name ?? "My drive"}
    breadcrumbs={breadcrumbs}
    folders={folders}
    moveOptions={folderRows}
    files={files}
    search={search}
    error={errors.length ? errors.join(" ") : null}
    usage={usage ?? 0}
    usageAvailable={!usageError}
  />;
}
