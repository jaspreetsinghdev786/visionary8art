"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { done, fail, text, type ActionState } from "@/lib/action";
import { dateField } from "@/lib/admin";

/** Staff to-do list on the admin overview. Any signed-in staff member can add, tick off and remove tasks. */

export async function addTaskAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin("dashboard");
  const errors: Record<string, string[]> = {};
  const title = text(formData, "title");
  if (!title || title.length > 140) errors.title = ["Enter a task of up to 140 characters."];
  const note = text(formData, "note");
  if (note && note.length > 1000) errors.note = ["Keep the note under 1000 characters."];
  const dueAt = dateField(formData, "dueAt", errors);
  if (Object.keys(errors).length) return fail("Please check the highlighted fields.", errors);

  await db.adminTask.create({ data: { title: title!, note, dueAt, createdById: admin.id } });
  revalidatePath("/admin");
  return done("Task added.");
}

export async function toggleTaskAction(taskId: string, _prev: ActionState, _formData: FormData): Promise<ActionState> {
  await requireAdmin("dashboard");
  const task = await db.adminTask.findUnique({ where: { id: taskId }, select: { doneAt: true } });
  if (!task) return fail("That task no longer exists.");
  await db.adminTask.update({ where: { id: taskId }, data: { doneAt: task.doneAt ? null : new Date() } });
  revalidatePath("/admin");
  return done();
}

export async function deleteTaskAction(taskId: string, _prev: ActionState, _formData: FormData): Promise<ActionState> {
  await requireAdmin("dashboard");
  await db.adminTask.deleteMany({ where: { id: taskId } });
  revalidatePath("/admin");
  return done();
}
