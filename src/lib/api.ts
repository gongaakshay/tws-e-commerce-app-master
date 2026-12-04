import { NextResponse } from "next/server";
import { ZodError } from "zod";

export function validationError(error: ZodError) {
  return NextResponse.json(
    { error: error.issues[0]?.message || "Invalid request" },
    { status: 400 }
  );
}

export function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function requestError(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}
