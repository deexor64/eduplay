"use server";

import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import userPermissionCheck from "@/lib/utils/userPermissionCheck";
import { readExercise } from "@/services/assessment/contracts";
import { metadata } from "@/services/assessment/review";

const text = z.string().trim().min(1);
const template = z.object({
  templateCode: text,
  title: text,
  description: text,
  templateType: text,
  sampleActivity: metadata
    .omit({ isScored: true })
    .extend({ activityData: z.record(z.unknown()) })
    .passthrough(),
});

async function loadTemplate(directory: string, code: string) {
  const raw = await readFile(path.join(directory, code, "meta.json"), "utf8");
  const { templateCode, sampleActivity, ...fields } = template.parse(JSON.parse(raw));
  if (
    templateCode !== code ||
    sampleActivity.templateCode !== code ||
    !readExercise(code, sampleActivity.activityData)
  ) {
    throw Error("Invalid template sample");
  }
  // Preserve bundled JSON such as legacy isGraded, without storing the compiled prompt.
  return {
    templateCode,
    fields: { ...fields, sampleActivity: sampleActivity as Prisma.InputJsonObject },
  };
}

/** Refresh the bundled catalogue atomically. Never delete retired codes or edit lessons. */
export async function syncTemplates(token: string) {
  const userPermissions = await userPermissionCheck(token, ["TEACHER"], ["ADMIN"]);
  if (!userPermissions.status) throw new Error("Unauthorized");

  try {
    const directory = path.join(process.cwd(), "src/templates");
    const entries = await readdir(directory, { withFileTypes: true });
    const codes = entries
      .filter((entry) => entry.isDirectory() && /^\d+-[\w-]+-tmpl$/.test(entry.name))
      .map((entry) => entry.name)
      .sort();
    const templates = await Promise.all(codes.map((code) => loadTemplate(directory, code)));
    await prisma.$transaction(
      templates.map(({ templateCode, fields }) =>
        prisma.template.upsert({
          where: { templateCode },
          create: { templateCode, ...fields },
          update: fields,
        }),
      ),
    );
  } catch {
    throw new Error("Failed to sync templates");
  }
}
