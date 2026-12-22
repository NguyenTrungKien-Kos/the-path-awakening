import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  createEmptyVirtualInput,
  type VirtualInputState,
} from "@/components/game/game-canvas";
import {
  computeJoystickDirection,
  JOYSTICK_RADIUS_PX,
  MobileTouchControls,
} from "@/components/game/mobile-touch-controls";

function mockJoystickRect(el: HTMLElement) {
  vi.spyOn(el, "getBoundingClientRect").mockReturnValue({
    left: 100,
    top: 200,
    width: 112,
    height: 112,
    right: 212,
    bottom: 312,
    x: 100,
    y: 200,
    toJSON: () => ({}),
  });
}

describe("computeJoystickDirection", () => {
  it("ignores deltas inside the 20% deadzone and clamps thumb travel to 56px", () => {
    const dead = computeJoystickDirection(6, -6);
    expect(dead.up).toBe(false);
    expect(dead.down).toBe(false);
    expect(dead.left).toBe(false);
    expect(dead.right).toBe(false);

    const clamped = computeJoystickDirection(120, 0);
    expect(clamped.right).toBe(true);
    expect(clamped.knobX).toBeCloseTo(JOYSTICK_RADIUS_PX, 4);
    expect(clamped.knobY).toBeCloseTo(0, 4);
  });

  it("maps angles cleanly to all 8 directions", () => {
    expect(computeJoystickDirection(0, -40)).toMatchObject({
      up: true,
      down: false,
      left: false,
      right: false,
    });
    expect(computeJoystickDirection(40, -40)).toMatchObject({
      up: true,
      down: false,
      left: false,
      right: true,
    });
    expect(computeJoystickDirection(40, 0)).toMatchObject({
      up: false,
      down: false,
      left: false,
      right: true,
    });
    expect(computeJoystickDirection(40, 40)).toMatchObject({
      up: false,
      down: true,
      left: false,
      right: true,
    });
    expect(computeJoystickDirection(0, 40)).toMatchObject({
      up: false,
      down: true,
      left: false,
      right: false,
    });
    expect(computeJoystickDirection(-40, 40)).toMatchObject({
      up: false,
      down: true,
      left: true,
      right: false,
    });
    expect(computeJoystickDirection(-40, 0)).toMatchObject({
      up: false,
      down: false,
      left: true,
      right: false,
    });
    expect(computeJoystickDirection(-40, -40)).toMatchObject({
      up: true,
      down: false,
      left: true,
      right: false,
    });
  });
});

describe("MobileTouchControls", () => {
  it("supports independent multi-touch pointerIds for joystick movement and combat actions", () => {
    const virtualInputRef: { current: VirtualInputState | null } = {
      current: createEmptyVirtualInput(),
    };
    const onUnlockAudio = vi.fn();

    render(
      <MobileTouchControls
        virtualInputRef={virtualInputRef}
        pathway="FLAMUS"
        mana={60}
        skillManaCost={20}
        dashManaCost={12}
        onUnlockAudio={onUnlockAudio}
      />,
    );

    const joystick = screen.getByRole("application", {
      name: "Movement joystick",
    });
    mockJoystickRect(joystick);
    const setCaptureSpy = vi.fn();
    joystick.setPointerCapture = setCaptureSpy;

    // Center of joystick is (156, 256). Drag up-right with pointerId 1.
    fireEvent.pointerDown(joystick, {
      pointerId: 1,
      clientX: 196,
      clientY: 216,
    });
    expect(setCaptureSpy).toHaveBeenCalledWith(1);
    expect(virtualInputRef.current).toMatchObject({
      up: true,
      down: false,
      left: false,
      right: true,
    });

    // Unrelated pointerId 99 cannot hijack joystick
    fireEvent.pointerMove(joystick, {
      pointerId: 99,
      clientX: 116,
      clientY: 296,
    });
    expect(virtualInputRef.current).toMatchObject({
      up: true,
      right: true,
      left: false,
      down: false,
    });

    // While holding joystick (pointerId 1), press Attack (2), Skill 1/2/3 (3, 5, 6), Dash (4)
    const attackBtn = screen.getByRole("button", { name: "Attack (J)" });
    const skillBtn = screen.getByRole("button", { name: "Pathway Skill (K)" });
    const skill2Btn = screen.getByRole("button", { name: "Pathway Skill 2 (U)" });
    const skill3Btn = screen.getByRole("button", { name: "Pathway Skill 3 (I)" });
    const dashBtn = screen.getByRole("button", { name: "Dash (Space)" });

    fireEvent.pointerDown(attackBtn, { pointerId: 2 });
    fireEvent.pointerDown(skillBtn, { pointerId: 3 });
    fireEvent.pointerDown(dashBtn, { pointerId: 4 });
    fireEvent.pointerDown(skill2Btn, { pointerId: 5 });
    fireEvent.pointerDown(skill3Btn, { pointerId: 6 });

    expect(virtualInputRef.current).toEqual({
      up: true,
      down: false,
      left: false,
      right: true,
      attackPressed: true,
      skillPressed: true,
      skill2Pressed: true,
      skill3Pressed: true,
      dashPressed: true,
    });

    // Releasing Attack pointerId 2 keeps joystick pointerId 1 moving
    fireEvent.pointerUp(attackBtn, { pointerId: 2 });
    expect(virtualInputRef.current?.up).toBe(true);
    expect(virtualInputRef.current?.right).toBe(true);

    // Dragging joystick (pointerId 1) down-left updates direction
    fireEvent.pointerMove(joystick, {
      pointerId: 1,
      clientX: 116,
      clientY: 296,
    });
    expect(virtualInputRef.current).toMatchObject({
      up: false,
      down: true,
      left: true,
      right: false,
    });

    // Releasing joystick clears directional state
    fireEvent.pointerUp(joystick, { pointerId: 1 });
    expect(virtualInputRef.current).toMatchObject({
      up: false,
      down: false,
      left: false,
      right: false,
    });
    expect(onUnlockAudio).toHaveBeenCalled();
  });

  it("arranges Dash, Skill 1, 2, 3 in a smaller quarter-circle arc around the larger Attack button", () => {
    const virtualInputRef: { current: VirtualInputState | null } = {
      current: createEmptyVirtualInput(),
    };

    render(
      <MobileTouchControls
        virtualInputRef={virtualInputRef}
        pathway="FLAMUS"
        mana={80}
      />,
    );

    const arcContainer = screen.getByTestId("mobile-action-arc");
    expect(arcContainer.className).toContain("size-[148px]");

    const attackBtn = screen.getByRole("button", { name: "Attack (J)" });
    const dashBtn = screen.getByRole("button", { name: "Dash (Space)" });
    const skill1Btn = screen.getByRole("button", { name: "Pathway Skill (K)" });
    const skill2Btn = screen.getByRole("button", { name: "Pathway Skill 2 (U)" });
    const skill3Btn = screen.getByRole("button", { name: "Pathway Skill 3 (I)" });

    expect(attackBtn.className).toContain("size-[72px]");
    expect(attackBtn.style.right).toBe("0px");
    expect(attackBtn.style.bottom).toBe("0px");

    for (const btn of [dashBtn, skill1Btn, skill2Btn, skill3Btn]) {
      expect(btn.className).toContain("size-[44px]");
      expect(arcContainer).toContainElement(btn);
    }

    // Arc progresses from bottom-left (Dash) up-right to top (Skill 3)
    const arcPositions = [dashBtn, skill1Btn, skill2Btn, skill3Btn].map(
      (btn) => ({
        right: parseFloat(btn.style.right),
        bottom: parseFloat(btn.style.bottom),
      }),
    );
    for (let i = 1; i < arcPositions.length; i += 1) {
      expect(arcPositions[i].bottom).toBeGreaterThan(arcPositions[i - 1].bottom);
      expect(arcPositions[i].right).toBeLessThan(arcPositions[i - 1].right);
    }

    for (const pcBadge of ["J", "SP", "K", "U", "I"]) {
      expect(screen.queryByText(pcBadge)).toBeNull();
    }
  });

  it("omits the circular Interact (E) button on mobile and renders only combat & movement controls", () => {
    const virtualInputRef: { current: VirtualInputState | null } = {
      current: createEmptyVirtualInput(),
    };

    render(
      <MobileTouchControls
        virtualInputRef={virtualInputRef}
        pathway="AQUAMUS"
        mana={50}
      />,
    );

    expect(screen.queryByRole("button", { name: /Interact/i })).toBeNull();
    expect(screen.queryByText("E")).toBeNull();
    expect(
      screen.getByRole("application", { name: "Movement joystick" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Attack (J)" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Pathway Skill (K)" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Pathway Skill 2 (U)" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Pathway Skill 3 (I)" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Dash (Space)" }),
    ).toBeInTheDocument();
  });

  it("dims Skill and Dash when pathway is NONE or mana is insufficient", () => {
    const virtualInputRef: { current: VirtualInputState | null } = {
      current: createEmptyVirtualInput(),
    };

    const { rerender } = render(
      <MobileTouchControls
        virtualInputRef={virtualInputRef}
        pathway="NONE"
        mana={5}
        skillManaCost={18}
        dashManaCost={12}
      />,
    );

    const skillBtn = screen.getByRole("button", { name: "Pathway Skill (K)" });
    const skill2Btn = screen.getByRole("button", { name: "Pathway Skill 2 (U)" });
    const skill3Btn = screen.getByRole("button", { name: "Pathway Skill 3 (I)" });
    const dashBtn = screen.getByRole("button", { name: "Dash (Space)" });

    expect(skillBtn).toHaveAttribute("aria-disabled", "true");
    expect(skillBtn.className).toContain("opacity-45");
    expect(skill2Btn).toHaveAttribute("aria-disabled", "true");
    expect(skill3Btn).toHaveAttribute("aria-disabled", "true");
    expect(dashBtn).toHaveAttribute("aria-disabled", "true");
    expect(dashBtn.className).toContain("opacity-45");

    fireEvent.pointerDown(skillBtn, { pointerId: 2 });
    fireEvent.pointerDown(skill2Btn, { pointerId: 5 });
    fireEvent.pointerDown(skill3Btn, { pointerId: 6 });
    fireEvent.pointerDown(dashBtn, { pointerId: 3 });
    expect(virtualInputRef.current?.skillPressed).toBe(false);
    expect(virtualInputRef.current?.skill2Pressed).toBe(false);
    expect(virtualInputRef.current?.skill3Pressed).toBe(false);
    expect(virtualInputRef.current?.dashPressed).toBe(false);

    rerender(
      <MobileTouchControls
        virtualInputRef={virtualInputRef}
        pathway="BLOOMUS"
        mana={40}
        skillManaCost={18}
        skill2ManaCost={18}
        skill3ManaCost={30}
        skillCooldowns={[0, 2.5, 0]}
        dashManaCost={12}
      />,
    );

    expect(skillBtn).toHaveAttribute("aria-disabled", "false");
    expect(skillBtn.className).not.toContain("opacity-45");
    expect(skill2Btn).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByText("2.5")).toBeInTheDocument();
    expect(skill3Btn).toHaveAttribute("aria-disabled", "false");
    expect(dashBtn).toHaveAttribute("aria-disabled", "false");
    expect(dashBtn.className).not.toContain("opacity-45");
  });

  it("hides and clears virtualInputRef on visible=false, pointercancel, window blur, and prevents context menu", () => {
    const virtualInputRef: { current: VirtualInputState | null } = {
      current: createEmptyVirtualInput(),
    };

    const { rerender } = render(
      <MobileTouchControls
        virtualInputRef={virtualInputRef}
        pathway="FLAMUS"
        mana={60}
        visible={true}
      />,
    );

    const root = screen.getByRole("group", { name: "Mobile touch controls" });
    const contextMenuEvent = new MouseEvent("contextmenu", {
      bubbles: true,
      cancelable: true,
    });
    root.dispatchEvent(contextMenuEvent);
    expect(contextMenuEvent.defaultPrevented).toBe(true);

    const joystick = screen.getByRole("application", {
      name: "Movement joystick",
    });
    mockJoystickRect(joystick);

    fireEvent.pointerDown(joystick, {
      pointerId: 1,
      clientX: 156,
      clientY: 210,
    });
    expect(virtualInputRef.current?.up).toBe(true);

    // pointercancel resets joystick
    fireEvent.pointerCancel(joystick, { pointerId: 1 });
    expect(virtualInputRef.current?.up).toBe(false);

    // window blur clears virtual input
    fireEvent.pointerDown(joystick, {
      pointerId: 2,
      clientX: 200,
      clientY: 256,
    });
    expect(virtualInputRef.current?.right).toBe(true);
    fireEvent(window, new Event("blur"));
    expect(virtualInputRef.current).toEqual(createEmptyVirtualInput());

    // visible={false} (e.g. paused / portrait-blocked / dead) hides and clears input
    fireEvent.pointerDown(joystick, {
      pointerId: 3,
      clientX: 112,
      clientY: 256,
    });
    expect(virtualInputRef.current?.left).toBe(true);

    // visibilitychange to hidden also clears virtual input & active capture
    const originalVisibilityDescriptor = Object.getOwnPropertyDescriptor(
      document,
      "visibilityState",
    );
    try {
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        value: "hidden",
      });
      fireEvent(document, new Event("visibilitychange"));
      expect(virtualInputRef.current).toEqual(createEmptyVirtualInput());
    } finally {
      if (originalVisibilityDescriptor) {
        Object.defineProperty(
          document,
          "visibilityState",
          originalVisibilityDescriptor,
        );
      } else {
        delete (document as { visibilityState?: DocumentVisibilityState })
          .visibilityState;
      }
    }

    // lostpointercapture clears joystick movement
    fireEvent.pointerDown(joystick, {
      pointerId: 4,
      clientX: 156,
      clientY: 300,
    });
    expect(virtualInputRef.current?.down).toBe(true);
    fireEvent(
      joystick,
      Object.assign(new Event("lostpointercapture", { bubbles: true }), {
        pointerId: 4,
      }),
    );
    expect(virtualInputRef.current?.down).toBe(false);

    // visible={false} (e.g. paused / portrait-blocked / dead) hides and clears input
    fireEvent.pointerDown(joystick, {
      pointerId: 5,
      clientX: 112,
      clientY: 256,
    });
    expect(virtualInputRef.current?.left).toBe(true);

    rerender(
      <MobileTouchControls
        virtualInputRef={virtualInputRef}
        pathway="FLAMUS"
        mana={60}
        visible={false}
      />,
    );

    expect(
      screen.queryByRole("group", { name: "Mobile touch controls" }),
    ).toBeNull();
    expect(virtualInputRef.current).toEqual(createEmptyVirtualInput());
  });
});
