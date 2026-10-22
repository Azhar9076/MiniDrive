"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const idSchema = z.string().uuid();
const nameSchema = z.string().trim().min(1).max(255).refine((name) => !name.includes("/"), "Names cannot contain '/'.");
const parentSchema = z.union([z.literal(""), z.string().uuid()]);

function path(folderId: string) {
  return folderId ? `/drive/${folderId}` : "/drive";
}

function fail(folderId: string, message: string): never {
  redirect(`${path(folderId)}?error=${encodeURIComponent(message)}`);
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

export async function renameFileAction(formData: FormData) {
  const id = idSchema.safeParse(formData.get("id"));
  const current = parentSchema.safeParse(formData.get("currentFolderId"));
  const name = nameSchema.safeParse(formData.get("name"));
  if (!id.success || !current.success || !name.success) fail("", "Enter a valid file name.");

  const { supabase, user } = await currentUser();
  const { error } = await supabase.from("files").update({ name: name.data, updated_at: new Date().toISOString() }).eq("id", id.data).eq("user_id", user.id);
  if (error) fail(current.data, queryError(error.message));
  revalidatePath("/drive/[[...folderId]]", "page");
}

export async function deleteFileAction(formData: FormData) {
  const id = idSchema.safeParse(formData.get("id"));
  const current = parentSchema.safeParse(formData.get("currentFolderId"));
  if (!id.success || !current.success) fail("", "Choose a valid file to delete.");

  const { supabase, user } = await currentUser();
  const { data: file, error: lookupError } = await supabase.from("files").select("storage_path").eq("id", id.data).eq("user_id", user.id).maybeSingle();
  if (lookupError) fail(current.data, `Could not find the file: ${lookupError.message}`);
  if (!file) fail(current.data, "This file was not found or is no longer available.");
  const { error: storageError } = await supabase.storage.from("drive").remove([file.storage_path]);
  if (storageError) fail(current.data, `The file could not be removed from storage: ${storageError.message}`);

  const { error } = await supabase.from("files").delete().eq("id", id.data).eq("user_id", user.id);
  if (error) fail(current.data, `The file object was removed, but its row could not be deleted: ${error.message}`);
  revalidatePath("/drive/[[...folderId]]", "page");
}
