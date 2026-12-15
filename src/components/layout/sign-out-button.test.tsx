import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { TINY_SWORDS_ICONS } from "@/components/ui/tiny-swords";

const pushMock = vi.fn();
const refreshMock = vi.fn();
const signOutMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
    refresh: refreshMock,
  }),
}));

vi.mock("@/lib/auth-client", () => ({
  signOut: (...args: unknown[]) => signOutMock(...args),
}));

describe("SignOutButton", () => {
  beforeEach(() => {
    pushMock.mockReset();
    refreshMock.mockReset();
    signOutMock.mockReset();
  });

  it("renders a Tiny Swords red square X icon button without visible Sign Out text", () => {
    render(<SignOutButton />);

    const button = screen.getByRole("button", { name: "Sign out of account" });
    expect(button).toHaveAttribute("data-slot", "game-button");
    expect(button).toHaveAttribute("data-variant", "red");
    expect(button).toHaveAttribute("data-size", "small");
    expect(button).toHaveAttribute("data-shape", "square");
    expect(screen.queryByText(/Sign Out/i)).not.toBeInTheDocument();

    const icon = button.querySelector<HTMLElement>("[style*='background-image']");
    expect(icon).not.toBeNull();
    expect(icon?.style.backgroundImage).toContain(TINY_SWORDS_ICONS.exit);
  });

  it("signs out and redirects home when clicked", async () => {
    const user = userEvent.setup();
    signOutMock.mockResolvedValueOnce(undefined);

    render(<SignOutButton />);

    await user.click(
      screen.getByRole("button", { name: "Sign out of account" }),
    );

    await waitFor(() => {
      expect(signOutMock).toHaveBeenCalledTimes(1);
      expect(pushMock).toHaveBeenCalledWith("/");
      expect(refreshMock).toHaveBeenCalledTimes(1);
    });
  });
});
