"use client";

import * as React from "react";
import { EyeIcon, EyeOffIcon, FlameIcon, InfoIcon, ShieldCheckIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient, signIn, signUp } from "@/lib/auth-client";
import {
  deriveDisplayName,
  formatAuthValidationErrors,
  loginSchema,
  registerSchema,
  resolvePostAuthRedirect,
} from "@/lib/validations/auth";

export interface AuthFormProps {
  mode: "login" | "register";
}

function mapAuthErrorMessage(
  rawMessage: string | undefined,
  mode: "login" | "register",
): string {
  const normalized = (rawMessage ?? "").toLowerCase();

  if (normalized.includes("invalid email or password")) {
    return "Email hoặc mật khẩu không chính xác. Vui lòng kiểm tra lại.";
  }
  if (normalized.includes("already exists") || normalized.includes("already in use")) {
    return "Email này đã được đăng ký. Bạn hãy chuyển sang trang Đăng nhập.";
  }
  if (normalized.includes("password") && normalized.includes("short")) {
    return "Mật khẩu phải có ít nhất 8 ký tự.";
  }

  return mode === "login"
    ? "Không thể đăng nhập lúc này. Vui lòng kiểm tra thông tin và thử lại."
    : "Không thể tạo tài khoản lúc này. Vui lòng kiểm tra thông tin và thử lại.";
}

/**
 * Shared authentication card for `/login` and `/register`.
 * Validates with Zod 4 (`z.email()`, `z.flattenError()`) and routes users by server role.
 */
export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const isRegister = mode === "register";

  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [fieldErrors, setFieldErrors] = React.useState<
    Record<string, string[] | undefined>
  >({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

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
    const sessionUser = sessionResult.data?.user as { role?: string } | undefined;
    return sessionUser?.role ?? "PLAYER";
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
        router.push(resolvePostAuthRedirect(role, callbackUrl));
        router.refresh();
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
      router.push(resolvePostAuthRedirect(role, callbackUrl));
      router.refresh();
    } catch {
      setFormError(mapAuthErrorMessage(undefined, mode));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card className="w-full max-w-md border-border/90 bg-card/95 shadow-2xl shadow-black/50">
      <CardHeader className="space-y-2 border-b border-border/80 pb-4">
        <div className="flex items-center justify-between gap-2">
          <Badge variant="secondary" className="gap-1.5">
            <FlameIcon aria-hidden="true" className="size-3 text-primary" />
            <span>Shivering Candle</span>
          </Badge>
          <Badge variant="outline">
            {isRegister ? "Tài khoản Player" : "Better Auth"}
          </Badge>
        </div>

        <h1 className="text-xl leading-snug font-semibold tracking-tight text-foreground">
          {isRegister ? "Đăng ký Nhà Thám Hiểm" : "Đăng nhập Hành Trình"}
        </h1>
        <CardDescription>
          {isRegister
            ? "Khởi tạo tài khoản để lưu trữ tối đa 5 Save Slots (Save I – Save V)."
            : "Đăng nhập để tiếp tục Save Slots hoặc truy cập bảng điều khiển Game Master."}
        </CardDescription>
      </CardHeader>

      <form onSubmit={handleSubmit} noValidate>
        <CardContent className="space-y-4 pt-5">
          <div className="rounded-lg border border-primary/35 bg-primary/10 p-3 text-xs leading-relaxed text-foreground">
            <div className="flex items-start gap-2">
              <InfoIcon
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-primary"
              />
              <p>
                Bạn có thể dùng <strong>bất kỳ email đúng định dạng</strong> (ví dụ{" "}
                <code className="rounded bg-background/70 px-1 py-0.5 font-mono text-primary">
                  ten@example.com
                </code>
                ) và <strong>mật khẩu bất kỳ từ 8 ký tự trở lên</strong> để tạo
                tài khoản ngay — không cần xác minh email.
              </p>
            </div>
          </div>

          {formError && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/45 bg-destructive/15 px-3 py-2.5 text-sm text-destructive"
            >
              {formError}
            </div>
          )}

          {isRegister && (
            <div className="space-y-1.5">
              <Label htmlFor="auth-name">
                Tên hiển thị <span className="text-xs text-muted-foreground">(tuỳ chọn)</span>
              </Label>
              <Input
                id="auth-name"
                name="name"
                type="text"
                autoComplete="nickname"
                placeholder="Để trống sẽ tự lấy theo email"
                value={name}
                onChange={(event) => setName(event.target.value)}
                aria-invalid={Boolean(fieldErrors.name?.length)}
                aria-describedby={fieldErrors.name?.length ? "auth-name-error" : undefined}
              />
              {fieldErrors.name?.[0] && (
                <p id="auth-name-error" role="alert" className="text-xs text-destructive">
                  {fieldErrors.name[0]}
                </p>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="auth-email">Email</Label>
            <Input
              id="auth-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="ten@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={Boolean(fieldErrors.email?.length)}
              aria-describedby={fieldErrors.email?.length ? "auth-email-error" : undefined}
              required
            />
            {fieldErrors.email?.[0] && (
              <p id="auth-email-error" role="alert" className="text-xs text-destructive">
                {fieldErrors.email[0]}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="auth-password">Mật khẩu (tối thiểu 8 ký tự)</Label>
            <div className="relative">
              <Input
                id="auth-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete={isRegister ? "new-password" : "current-password"}
                placeholder="Nhập ít nhất 8 ký tự"
                className="pr-10"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                aria-invalid={Boolean(fieldErrors.password?.length)}
                aria-describedby={
                  fieldErrors.password?.length ? "auth-password-error" : undefined
                }
                required
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="absolute top-1 right-1 text-muted-foreground hover:text-foreground"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              >
                {showPassword ? (
                  <EyeOffIcon aria-hidden="true" />
                ) : (
                  <EyeIcon aria-hidden="true" />
                )}
              </Button>
            </div>
            {fieldErrors.password?.[0] && (
              <p id="auth-password-error" role="alert" className="text-xs text-destructive">
                {fieldErrors.password[0]}
              </p>
            )}
          </div>

          {!isRegister && (
            <div className="rounded-lg border border-border bg-muted/50 p-3 text-xs text-muted-foreground">
              <div className="mb-1 flex items-center gap-1.5 font-medium text-foreground">
                <ShieldCheckIcon aria-hidden="true" className="size-3.5 text-primary" />
                <span>Điều hướng tự động theo vai trò</span>
              </div>
              <p>
                <strong>Player</strong> vào thẳng{" "}
                <code className="font-mono text-foreground">/saves</code>;{" "}
                <strong>Game Master</strong> vào{" "}
                <code className="font-mono text-foreground">/gm</code> (kèm lối vào{" "}
                <code className="font-mono text-foreground">/saves</code> để thử game).
              </p>
            </div>
          )}
        </CardContent>

        <CardFooter className="mt-5 flex flex-col gap-3">
          <Button
            type="submit"
            size="lg"
            className="w-full font-semibold"
            disabled={isSubmitting}
          >
            {isSubmitting
              ? isRegister
                ? "Đang tạo tài khoản..."
                : "Đang đăng nhập..."
              : isRegister
                ? "Tạo tài khoản & Vào game"
                : "Đăng nhập"}
          </Button>

          <p className="text-center text-xs text-muted-foreground">
            {isRegister ? (
              <>
                Đã có tài khoản?{" "}
                <Link
                  href="/login"
                  className="font-medium text-primary underline-offset-4 hover:underline"
                >
                  Đăng nhập ngay
                </Link>
              </>
            ) : (
              <>
                Chưa có tài khoản?{" "}
                <Link
                  href="/register"
                  className="font-medium text-primary underline-offset-4 hover:underline"
                >
                  Đăng ký miễn phí
                </Link>
              </>
            )}
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
