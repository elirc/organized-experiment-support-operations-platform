import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { isAppError } from "@/server/errors/app-error";

export async function withRouteHandler<T>(handler: () => Promise<T>) {
  try {
    const result = await handler();
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        {
          error: "Validation failed",
          issues: error.flatten(),
        },
        { status: 400 },
      );
    }

    if (isAppError(error)) {
      return NextResponse.json(
        {
          error: error.message,
          code: error.code,
        },
        { status: error.statusCode },
      );
    }

    console.error(error);

    return NextResponse.json(
      {
        error: "Internal server error",
      },
      { status: 500 },
    );
  }
}
