"use client";

import * as React from "react";
import { EyeIcon, EyeOffIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { ParchmentScroll } from "@/components/title/parchment-scroll";
import { GameButton, GameRibbonTitle } from "@/components/ui/tiny-swords";
import { authClient, signIn, signUp } from "@/lib/auth-client";
import { tryLockLandscape } from "@/lib/mobile/orientation";
import {
  deriveDisplayName,
  formatAuthValidationErrors,
  loginSchema,
  registerSchema,
  resolvePostAuthRedirect,
} from "@/lib/validations/auth";

export interface AuthFormProps {
  mode?: "login" | "register";
}

function mapAuthErrorMessage(
  rawMessage: string | undefined,
  mode: "login" | "register",
): string {
  const normalized = (rawMessage ?? "").toLowerCase();

  if (normalized.includes("invalid email or password")) {
    return "Incorrect email or password. Please check and try again.";
  }
  if (
    normalized.includes("already exists") ||
    normalized.includes("already in use")
  ) {
    return "This email is already registered. Please switch to Login.";
  }
  if (normalized.includes("password") && normalized.includes("short")) {
    return "Password must be at least 8 characters.";
  }

  return mode === "login"
    ? "Unable to log in right now. Please check your credentials and try again."
    : "Unable to create account right now. Please check your details and try again.";
}

/**
 * Pixel-fantasy Parchment Scroll authentication form supporting instant
 * toggling between Login (`LOGIN`) and Registration (`CREATE ACCOUNT`).
 */
export function AuthForm({ mode = "login" }: AuthFormProps) {
  const router = useRouter();
  const [activeMode, setActiveMode] = React.useState<"login" | "register">(mode);
  const isRegister = activeMode === "register";

  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [fieldErrors, setFieldErrors] = React.useState<
    Record<string, string[] | undefined>
  >({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  function handleSwitchMode(nextMode: "login" | "register") {
    setActiveMode(nextMode);
    setFieldErrors({});
    setFormError(null);
  }

  async function resolveSignedInRole(userObj: unknown): Promise<string | null> {
    if (
      userObj &&
      typeof userObj === "object" &&
      "role" in userObj &&
      typeof (userObj as { role?: unknown }).role === "string"
    ) {
      return (userObj as { role: string }).role;
    }

    const sessionResult = await authClient.getSession();
    const sessionUser = sessionResult.data?.user as
      | { role?: string }
      | undefined;
    return sessionUser?.role ?? "PLAYER";
  }

  function finishAuthRedirect(role: string | null, callbackUrl: string | null) {
    if (role === "PLAYER") {
      void tryLockLandscape();
    }
    router.push(resolvePostAuthRedirect(role, callbackUrl));
    router.refresh();
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const parsed = isRegister
      ? registerSchema.safeParse({ name, email, password })
      : loginSchema.safeParse({ email, password });

    if (!parsed.success) {
      const flattened = formatAuthValidationErrors(parsed.error);
      setFieldErrors(flattened.fieldErrors);
      setFormError(flattened.formErrors[0] ?? null);
      return;
    }

    setIsSubmitting(true);
    try {
      const callbackUrl =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("callbackUrl")
          : null;

      if (isRegister) {
        const displayName = deriveDisplayName(parsed.data.email, name);
        const result = await signUp.email({
          name: displayName,
          email: parsed.data.email,
          password: parsed.data.password,
        });

        if (result.error) {
          setFormError(mapAuthErrorMessage(result.error.message, "register"));
          return;
        }

        const role = await resolveSignedInRole(result.data?.user);
        finishAuthRedirect(role, callbackUrl);
        return;
      }

      const result = await signIn.email({
        email: parsed.data.email,
        password: parsed.data.password,
      });

      if (result.error) {
        setFormError(mapAuthErrorMessage(result.error.message, "login"));
        return;
      }

      const role = await resolveSignedInRole(result.data?.user);
      finishAuthRedirect(role, callbackUrl);
    } catch {
      setFormError(mapAuthErrorMessage(undefined, activeMode));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <ParchmentScroll
      className="w-full max-w-[396px]"
      bodyClassName="px-1 py-1 sm:px-2 sm:py-1.5"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
        <div className="flex flex-col items-center gap-1.5 border-b border-[#7c592d]/35 pb-2.5 text-center">
          <GameRibbonTitle color="red" size="small" as="h2">
            {isRegister ? "CREATE ACCOUNT" : "ADVENTURER LOGIN"}
          </GameRibbonTitle>
          {isRegister && (
            <p className="mt-0.5 text-[11px] leading-snug text-[#543a1c]">
              Use any valid email address and a password of at least 8 characters.
            </p>
          )}
        </div>

        {formError && (
          <div
            role="alert"
            className="border-2 border-[#7f1d1d] bg-[#f8d7da]/80 px-2.5 py-2 text-xs font-medium text-[#7f1d1d]"
          >
            {formError}
          </div>
        )}

        {isRegister && (
          <div className="space-y-1">
            <label
              htmlFor="auth-name"
              className="font-pixel-fantasy block text-xs font-bold tracking-[0.1em] text-[#22160c] uppercase"
            >
              DISPLAY NAME{" "}
              <span className="font-sans text-[10px] font-normal normal-case text-[#5b3d1d]">
                (optional)
              </span>
            </label>
            <input
              id="auth-name"
              name="name"
              type="text"
              autoComplete="nickname"
              placeholder="Leave blank to derive from email"
              value={name}
              onChange={(event) => setName(event.target.value)}
              aria-invalid={Boolean(fieldErrors.name?.length)}
              aria-describedby={
                fieldErrors.name?.length ? "auth-name-error" : undefined
              }
              className="h-9 w-full border-2 border-[#4d3319] bg-[#f7e9c7] px-2.5 text-sm text-[#1e1309] shadow-[inset_0_2px_4px_rgba(61,38,14,0.22)] placeholder:text-[#846741] focus:border-[#1b1109] focus:ring-2 focus:ring-[#8f5e21]/50 focus:outline-none"
            />
            {fieldErrors.name?.[0] && (
              <p
                id="auth-name-error"
                role="alert"
                className="text-[11px] font-medium text-[#7f1d1d]"
              >
                {fieldErrors.name[0]}
              </p>
            )}
          </div>
        )}

        <div className="space-y-1">
          <label
            htmlFor="auth-email"
            className="font-pixel-fantasy block text-xs font-bold tracking-[0.12em] text-[#22160c] uppercase"
          >
            EMAIL
          </label>
          <input
            id="auth-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="name@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={Boolean(fieldErrors.email?.length)}
            aria-describedby={
              fieldErrors.email?.length ? "auth-email-error" : undefined
            }
            required
            className="h-9 w-full border-2 border-[#4d3319] bg-[#f7e9c7] px-2.5 text-sm text-[#1e1309] shadow-[inset_0_2px_4px_rgba(61,38,14,0.22)] placeholder:text-[#846741] focus:border-[#1b1109] focus:ring-2 focus:ring-[#8f5e21]/50 focus:outline-none"
          />
          {fieldErrors.email?.[0] && (
            <p
              id="auth-email-error"
              role="alert"
              className="text-[11px] font-medium text-[#7f1d1d]"
            >
              {fieldErrors.email[0]}
            </p>
          )}
        </div>

        <div className="space-y-1">
          <label
            htmlFor="auth-password"
            className="font-pixel-fantasy block text-xs font-bold tracking-[0.12em] text-[#22160c] uppercase"
          >
            PASSWORD
          </label>
          <div className="relative">
            <input
              id="auth-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete={isRegister ? "new-password" : "current-password"}
              placeholder="At least 8 characters"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-invalid={Boolean(fieldErrors.password?.length)}
              aria-describedby={
                fieldErrors.password?.length ? "auth-password-error" : undefined
              }
              required
              className="h-9 w-full border-2 border-[#4d3319] bg-[#f7e9c7] pr-9 pl-2.5 text-sm text-[#1e1309] shadow-[inset_0_2px_4px_rgba(61,38,14,0.22)] placeholder:text-[#846741] focus:border-[#1b1109] focus:ring-2 focus:ring-[#8f5e21]/50 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer p-1 text-[#5b3d1d] hover:text-[#1b1109] focus:outline-none"
            >
              {showPassword ? (
                <EyeOffIcon aria-hidden="true" className="size-4" />
              ) : (
                <EyeIcon aria-hidden="true" className="size-4" />
              )}
            </button>
          </div>
          {fieldErrors.password?.[0] && (
            <p
              id="auth-password-error"
              role="alert"
              className="text-[11px] font-medium text-[#7f1d1d]"
            >
              {fieldErrors.password[0]}
            </p>
          )}
        </div>

        <div className="flex flex-col items-center gap-2.5 pt-2">
          <GameButton
            type="submit"
            variant="blue"
            size="big"
            disabled={isSubmitting}
            className="font-pixel-fantasy w-full text-sm font-bold tracking-[0.16em] uppercase"
          >
            {isSubmitting
              ? isRegister
                ? "CREATING..."
                : "LOGGING IN..."
              : isRegister
                ? "CREATE ACCOUNT"
                : "LOGIN"}
          </GameButton>

          {isRegister ? (
            <button
              type="button"
              onClick={() => handleSwitchMode("login")}
              className="font-pixel-fantasy ts-cursor-pointer text-xs font-bold tracking-[0.1em] text-[#3b2314] underline decoration-[#3b2314]/60 underline-offset-4 transition-colors hover:text-[#0b0c14]"
            >
              BACK TO LOGIN
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleSwitchMode("register")}
              className="font-pixel-fantasy ts-cursor-pointer text-xs font-bold tracking-[0.1em] text-[#3b2314] underline decoration-[#3b2314]/60 underline-offset-4 transition-colors hover:text-[#0b0c14]"
            >
              CREATE ACCOUNT
            </button>
          )}
        </div>
      </form>
    </ParchmentScroll>
  );
}
