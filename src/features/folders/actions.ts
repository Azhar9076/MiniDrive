"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const idSchema = z.string().uuid();
const nameSchema = z.string().trim().min(1).max(255).refine((name) => !name.includes("/"), "Names cannot contain '/'.");
const parentSchema = z.union([z.literal(""), z.string().uuid()]);

function drivePath(folderId: string) {
  return folderId ? `/drive/${folderId}` : "/drive";
}

function fail(folderId: string, message: string): never {
  redirect(`${drivePath(folderId)}?error=${encodeURIComponent(message)}`);
}

function queryError(message: string) {
  return message.includes("duplicate key") || message.includes("unique constraint")
    ? "A folder or file with that name already exists here. Choose a different name."
    : message;
}

async function currentUser() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) redirect("/login");
  return { supabase, user: data.user };
}

export async function createFolderAction(formData: FormData) {
  const folderId = parentSchema.safeParse(formData.get("parentFolderId"));
  const name = nameSchema.safeParse(formData.get("name"));
  if (!folderId.success || !name.success) fail("", "Enter a folder name up to 255 characters without '/'.");

  const { supabase, user } = await currentUser();
  const { error } = await supabase.from("folders").insert({
    name: name.data,
    user_id: user.id,
    parent_folder_id: folderId.data || null,
  });
  if (error) fail(folderId.data, queryError(error.message));
  revalidatePath("/drive/[[...folderId]]", "page");
}

export async function renameFolderAction(formData: FormData) {
  const id = idSchema.safeParse(formData.get("id"));
  const current = parentSchema.safeParse(formData.get("currentFolderId"));
  const name = nameSchema.safeParse(formData.get("name"));
  if (!id.success || !current.success || !name.success) fail("", "Enter a valid folder name.");

  const { supabase, user } = await currentUser();
  const { error } = await supabase.from("folders").update({ name: name.data, updated_at: new Date().toISOString() }).eq("id", id.data).eq("user_id", user.id);
  if (error) fail(current.data, queryError(error.message));
  revalidatePath("/drive/[[...folderId]]", "page");
}

export async function deleteFolderAction(formData: FormData) {
  const id = idSchema.safeParse(formData.get("id"));
  const current = parentSchema.safeParse(formData.get("currentFolderId"));
  if (!id.success || !current.success) fail("", "Choose a valid folder to delete.");

  const { supabase, user } = await currentUser();
  const { data: paths, error: pathsError } = await supabase.rpc("get_folder_storage_paths", { target: id.data });
  if (pathsError) fail(current.data, `Could not list folder contents: ${pathsError.message}`);
  if (paths?.length) {
    for (let index = 0; index < paths.length; index += 100) {
      const { error: storageError } = await supabase.storage.from("drive").remove(paths.slice(index, index + 100));
      if (storageError) fail(current.data, `Folder contents could not be removed. The folder is still in your drive: ${storageError.message}`);
    }
  }

  // Storage objects are outside Postgres, so remove their bytes before the cascading row delete.
  const { data: removed, error } = await supabase.from("folders").delete().eq("id", id.data).eq("user_id", user.id).select("id").maybeSingle();
  if (error) fail(current.data, `Files were removed, but the folder row could not be deleted: ${error.message}`);
  if (!removed) fail(current.data, "This folder was not found or is no longer available.");
  revalidatePath("/drive/[[...folderId]]", "page");
}

export async function moveFileAction(formData: FormData) {
  const id = idSchema.safeParse(formData.get("id"));
  const target = parentSchema.safeParse(formData.get("targetFolderId"));
  const current = parentSchema.safeParse(formData.get("currentFolderId"));
  if (!id.success || !target.success || !current.success) fail("", "Choose a valid destination folder.");

  const { supabase, user } = await currentUser();
  const { error } = await supabase.from("files").update({ folder_id: target.data || null, updated_at: new Date().toISOString() }).eq("id", id.data).eq("user_id", user.id);
  if (error) fail(current.data, queryError(error.message));
  revalidatePath("/drive/[[...folderId]]", "page");
}
