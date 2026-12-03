import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthForm } from "@/components/auth/auth-form";

const pushMock = vi.fn();
const refreshMock = vi.fn();
const signInEmailMock = vi.fn();
const signUpEmailMock = vi.fn();
const getSessionMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
    refresh: refreshMock,
  }),
}));

vi.mock("@/lib/auth-client", () => ({
  signIn: {
    email: (...args: unknown[]) => signInEmailMock(...args),
  },
  signUp: {
    email: (...args: unknown[]) => signUpEmailMock(...args),
  },
  authClient: {
    getSession: (...args: unknown[]) => getSessionMock(...args),
  },
}));

describe("AuthForm", () => {
  beforeEach(() => {
    pushMock.mockReset();
    refreshMock.mockReset();
    signInEmailMock.mockReset();
    signUpEmailMock.mockReset();
    getSessionMock.mockReset();
  });

  it("displays open registration guidance and validates invalid input via Zod 4", async () => {
    const user = userEvent.setup();
    render(<AuthForm mode="register" />);

    expect(
      screen.getByText(/bất kỳ email đúng định dạng/i),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText("Email"), "invalid-email");
    await user.type(screen.getByLabelText(/Mật khẩu/), "12345");
    await user.click(
      screen.getByRole("button", { name: "Tạo tài khoản & Vào game" }),
    );

    expect(await screen.findByText(/email hợp lệ/i)).toBeInTheDocument();
    expect(screen.getByText(/ít nhất 8 ký tự/i)).toBeInTheDocument();
    expect(signUpEmailMock).not.toHaveBeenCalled();
  });

  it("redirects GAME_MASTER to /gm after login", async () => {
    const user = userEvent.setup();
    signInEmailMock.mockResolvedValueOnce({
      data: { user: { id: "gm-1", role: "GAME_MASTER" } },
      error: null,
    });

    render(<AuthForm mode="login" />);

    await user.type(screen.getByLabelText("Email"), "gm@pathawakening.demo");
    await user.type(screen.getByLabelText(/Mật khẩu/), "Master1234!");
    await user.click(screen.getByRole("button", { name: "Đăng nhập" }));

    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith("/gm");
      expect(refreshMock).toHaveBeenCalled();
    });
  });

  it("redirects PLAYER to /saves after register with derived display name", async () => {
    const user = userEvent.setup();
    signUpEmailMock.mockResolvedValueOnce({
      data: { user: { id: "p-1", role: "PLAYER" } },
      error: null,
    });

    render(<AuthForm mode="register" />);

    await user.type(screen.getByLabelText("Email"), "hero@example.com");
    await user.type(screen.getByLabelText(/Mật khẩu/), "Hero1234!");
    await user.click(
      screen.getByRole("button", { name: "Tạo tài khoản & Vào game" }),
    );

    await waitFor(() => {
      expect(signUpEmailMock).toHaveBeenCalledWith({
        name: "hero",
        email: "hero@example.com",
        password: "Hero1234!",
      });
      expect(pushMock).toHaveBeenCalledWith("/saves");
    });
  });
});
