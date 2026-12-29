import { NextResponse } from "next/server";

/** An error whose message is safe and useful to show to the person. */
export class AppError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/** Wraps a route so every failure becomes a clear JSON message. */
export function route<A extends unknown[]>(work: (...args: A) => Promise<NextResponse>) {
  return async (...args: A): Promise<NextResponse> => {
    try {
      return await work(...args);
    } catch (error) {
      if (error instanceof AppError) return json({ error: error.message }, error.status);
      const { code, constraint } = error as { code?: string; constraint?: string };
      if (code === "23505" && constraint === "families_name_per_trip") {
        return json({ error: "There is already a family with that name." }, 409);
      }
      if (code === "23505" && constraint === "logins_email_key") {
        return json({ error: "That email address already has an account. Log in, or choose “Forgot password?” there." }, 409);
      }
      console.error(error);
      return json({ error: "Something went wrong. Please try again." }, 500);
    }
  };
}
