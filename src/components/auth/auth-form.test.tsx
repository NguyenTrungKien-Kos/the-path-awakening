import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthForm } from "@/components/auth/auth-form";
import * as orientationModule from "@/lib/mobile/orientation";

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
    vi.restoreAllMocks();
    pushMock.mockReset();
    refreshMock.mockReset();
    signInEmailMock.mockReset();
    signUpEmailMock.mockReset();
    getSessionMock.mockReset();
  });

  it("renders EMAIL, PASSWORD, LOGIN, and switches into CREATE ACCOUNT mode inside the scroll", async () => {
    const user = userEvent.setup();
    render(<AuthForm mode="login" />);

    expect(screen.getByLabelText("EMAIL")).toBeInTheDocument();
    expect(screen.getByLabelText("PASSWORD")).toBeInTheDocument();
    const loginButton = screen.getByRole("button", { name: "LOGIN" });
    expect(loginButton).toBeInTheDocument();
    expect(loginButton).toHaveAttribute("data-slot", "game-button");
    expect(loginButton.closest("[data-slot='game-panel']")).toHaveAttribute(
      "data-variant",
      "banner",
    );

    await user.click(screen.getByRole("button", { name: "CREATE ACCOUNT" }));

    expect(screen.getByLabelText(/DISPLAY NAME/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "CREATE ACCOUNT" }),
    ).toHaveAttribute("type", "submit");
    expect(
      screen.getByRole("button", { name: "BACK TO LOGIN" }),
    ).toBeInTheDocument();
  });

  it("validates invalid registration input via Zod 4", async () => {
    const user = userEvent.setup();
    render(<AuthForm mode="register" />);

    await user.type(screen.getByLabelText("EMAIL"), "invalid-email");
    await user.type(screen.getByLabelText("PASSWORD"), "12345");
    await user.click(screen.getByRole("button", { name: "CREATE ACCOUNT" }));

    expect(
      await screen.findByText(/Please enter a valid email address/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Password must be at least 8 characters/i),
    ).toBeInTheDocument();
    expect(signUpEmailMock).not.toHaveBeenCalled();
  });

  it("redirects GAME_MASTER to /gm after LOGIN without locking landscape", async () => {
    const user = userEvent.setup();
    const lockSpy = vi
      .spyOn(orientationModule, "tryLockLandscape")
      .mockResolvedValue({ locked: false, fullscreen: false });
    signInEmailMock.mockResolvedValueOnce({
      data: { user: { id: "gm-1", role: "GAME_MASTER" } },
      error: null,
    });

    render(<AuthForm mode="login" />);

    await user.type(screen.getByLabelText("EMAIL"), "gm@pathawakening.demo");
    await user.type(screen.getByLabelText("PASSWORD"), "Master1234!");
    await user.click(screen.getByRole("button", { name: "LOGIN" }));

    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith("/gm");
      expect(refreshMock).toHaveBeenCalled();
    });
    expect(lockSpy).not.toHaveBeenCalled();
  });

  it("attempts landscape lock and redirects PLAYER to /saves after LOGIN", async () => {
    const user = userEvent.setup();
    const lockSpy = vi
      .spyOn(orientationModule, "tryLockLandscape")
      .mockResolvedValue({ locked: true, fullscreen: true });
    signInEmailMock.mockResolvedValueOnce({
      data: { user: { id: "p-1", role: "PLAYER" } },
      error: null,
    });

    render(<AuthForm mode="login" />);

    await user.type(screen.getByLabelText("EMAIL"), "hero@example.com");
    await user.type(screen.getByLabelText("PASSWORD"), "Hero1234!");
    await user.click(screen.getByRole("button", { name: "LOGIN" }));

    await waitFor(() => {
      expect(lockSpy).toHaveBeenCalledTimes(1);
      expect(pushMock).toHaveBeenCalledWith("/saves");
      expect(refreshMock).toHaveBeenCalled();
    });
  });

  it("redirects PLAYER to /saves after CREATE ACCOUNT with derived display name and attempts landscape lock", async () => {
    const user = userEvent.setup();
    const lockSpy = vi
      .spyOn(orientationModule, "tryLockLandscape")
      .mockResolvedValue({ locked: false, fullscreen: false });
    signUpEmailMock.mockResolvedValueOnce({
      data: { user: { id: "p-1", role: "PLAYER" } },
      error: null,
    });

    render(<AuthForm mode="register" />);

    await user.type(screen.getByLabelText("EMAIL"), "hero@example.com");
    await user.type(screen.getByLabelText("PASSWORD"), "Hero1234!");
    await user.click(screen.getByRole("button", { name: "CREATE ACCOUNT" }));

    await waitFor(() => {
      expect(signUpEmailMock).toHaveBeenCalledWith({
        name: "hero",
        email: "hero@example.com",
        password: "Hero1234!",
      });
      expect(lockSpy).toHaveBeenCalledTimes(1);
      expect(pushMock).toHaveBeenCalledWith("/saves");
    });
  });
});
