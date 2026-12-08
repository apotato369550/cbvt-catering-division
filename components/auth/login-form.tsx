"use client";

import { useActionState, useState } from "react";
import type { ActionResult } from "@/lib/result";
import { login } from "@/modules/team/actions";

export function LoginForm() {
  const [show, setShow] = useState(false);
  const initialState: ActionResult = {
    ok: true,
    data: undefined,
  };
  const [state, formAction, isPending] = useActionState(login, initialState);

  return (
    <div className="rounded-2xl bg-card p-8 text-card-foreground shadow-2xl">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
        Welcome back
      </p>

      <h1 className="mt-2 font-serif text-3xl font-bold">
        Sign in to your kitchen.
      </h1>

      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        Your daily operations, organized in one place.
      </p>

      <form action={formAction} className="mt-8 flex flex-col gap-5">
        <fieldset disabled={isPending} className="flex flex-col gap-5">
          <label className="text-sm font-medium">
            Email
            <input
              type="email"
              name="email"
              required
              autoComplete="email"
              placeholder="you@cbvtkitchen.com"
              className="mt-2 w-full rounded-lg border border-border bg-card px-3 py-3"
            />
          </label>

          <label className="text-sm font-medium">
            Password
            <div className="mt-2 flex rounded-lg border border-border">
              <input
                required
                name="password"
                autoComplete="current-password"
                type={show ? "text" : "password"}
                placeholder="Enter your password"
                className="min-w-0 flex-1 bg-card px-3 py-3 outline-none"
              />

              <button
                type="button"
                onClick={() => setShow(!show)}
                className="px-3 text-xs text-muted-foreground"
              >
                {show ? "Hide" : "Show"}
              </button>
            </div>
          </label>

          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <input type="checkbox" id="remember" name="remember" />

            <label htmlFor="remember">Remember me</label>
          </div>

          <button
            type="submit"
            className="rounded-lg bg-accent py-3 font-bold text-accent-foreground"
          >
            {isPending ? "Signing in…" : "Sign in"}
          </button>
        </fieldset>

        {state && !state.ok && (
          <p
            role="alert"
            className="rounded-lg bg-accent/15 p-3 text-sm text-accent-foreground"
          >
            {state.error}
          </p>
        )}
      </form>
    </div>
  );
}
