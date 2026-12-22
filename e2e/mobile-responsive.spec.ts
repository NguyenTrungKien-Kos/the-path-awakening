import { expect, type Locator, type Page, test } from "@playwright/test";

async function expectNoHorizontalOverflow(page: Page) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
}

async function expectWithinViewport(
  locator: Locator,
  viewport: { width: number; height: number },
  tolerancePx = 2,
) {
  await expect(locator).toBeVisible();
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(-tolerancePx);
  expect(box!.y).toBeGreaterThanOrEqual(-tolerancePx);
  expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width + tolerancePx);
  expect(box!.y + box!.height).toBeLessThanOrEqual(
    viewport.height + tolerancePx,
  );
  return box!;
}

function boxesOverlap(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

async function loginAs(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("EMAIL", { exact: true }).fill(email);
  await page.getByLabel("PASSWORD", { exact: true }).fill(password);
  const loginButton = page.getByRole("button", { name: "LOGIN" });
  await loginButton.scrollIntoViewIfNeeded();
  await loginButton.click();
}

async function enterGmLandscapeSave(
  page: Page,
  viewport: { width: number; height: number },
) {
  await loginAs(page, "gm@pathawakening.demo", "Master1234!");
  await expect(page).toHaveURL(/\/gm$/, { timeout: 15_000 });

  await page.getByRole("link", { name: "Open Save Slots" }).click();
  await expect(page).toHaveURL(/\/saves$/, { timeout: 15_000 });
  await expect(page.getByTestId("landscape-gate-overlay")).toHaveCount(0);

  // Verify all 5 Save Scrolls (SAVE I - SAVE V) fit cleanly inside 844x390
  for (const label of ["SAVE I", "SAVE II", "SAVE III", "SAVE IV", "SAVE V"]) {
    const scrollHeading = page.getByText(label, { exact: true });
    await expectWithinViewport(scrollHeading, viewport);
  }

  const emptySlots = page.getByRole("button", {
    name: /^Select Save .+ \(Empty\)$/i,
  });
  let createdFreshSlot = false;
  let chosenSlotRoman = "V";
  if ((await emptySlots.count()) > 0) {
    createdFreshSlot = true;
    const firstEmpty = emptySlots.first();
    const ariaName = (await firstEmpty.getAttribute("aria-label")) ?? "";
    const match = ariaName.match(/Select Save ([IV]+)/i);
    if (match?.[1]) {
      chosenSlotRoman = match[1];
    }
    await firstEmpty.click();
  } else {
    await page.getByRole("button", { name: /^Select Save V/i }).click();
  }

  const gameStartBtn = page.getByRole("button", { name: /GAME START/i });
  await expectWithinViewport(gameStartBtn, viewport);
  await gameStartBtn.click();
  await expect(page).toHaveURL(/\/play\/.+/, { timeout: 15_000 });

  const hudHeader = page.locator(
    'header[aria-label="Character status and HUD controls"]',
  );
  const skipCutsceneBtn = page.getByRole("button", { name: "Skip cutscene" });
  const reviveBtn = page.getByRole("button", { name: /COME BACK/i });
  await expect(async () => {
    const ready =
      (await hudHeader.isVisible()) ||
      (await skipCutsceneBtn.isVisible()) ||
      (await reviveBtn.isVisible());
    expect(ready).toBe(true);
  }).toPass({ timeout: 15_000 });

  if (await skipCutsceneBtn.isVisible()) {
    await skipCutsceneBtn.click();
    const nameInput = page.locator("#character-name-input");
    await expect(nameInput).toBeVisible();
    await nameInput.fill(`MobE2E${Date.now() % 1000}`);
    const confirmNameBtn = page.getByRole("button", {
      name: "Confirm & Enter Game",
    });
    await confirmNameBtn.scrollIntoViewIfNeeded();
    await expectWithinViewport(confirmNameBtn, viewport);
    await confirmNameBtn.click();
  }

  if (await reviveBtn.isVisible()) {
    await reviveBtn.click();
    await expect(
      page.getByRole("alertdialog", { name: "You Have Fallen" }),
    ).toHaveCount(0, { timeout: 15_000 });
  }

  await expect(hudHeader).toBeVisible({ timeout: 15_000 });

  return { hudHeader, createdFreshSlot, chosenSlotRoman };
}

test.describe("Mobile Portrait (390x844) @mobile-portrait", () => {
  test("allows smooth vertical scrolling without horizontal overflow on /, /login, and /register", async ({
    page,
  }) => {
    for (const route of ["/", "/login", "/register"]) {
      await page.goto(route);
      await expect(
        page.getByRole("heading", { name: "THE PATH AWAKENING" }),
      ).toBeVisible();
      await expectNoHorizontalOverflow(page);

      const submitBtn = page.getByRole("button", {
        name: route === "/register" ? "CREATE ACCOUNT" : "LOGIN",
      });
      await submitBtn.scrollIntoViewIfNeeded();
      await expectWithinViewport(submitBtn, { width: 390, height: 844 });
    }
  });

  test("blocks PLAYER on /saves with LandscapeGate and prevents selecting save slots", async ({
    page,
  }) => {
    await loginAs(page, "player@pathawakening.demo", "Player1234!");
    await expect(page).toHaveURL(/\/saves$/, { timeout: 15_000 });

    const gate = page.getByTestId("landscape-gate-overlay");
    await expect(gate).toBeVisible();
    await expect(
      gate.getByRole("heading", { name: "Rotate Your Device to Landscape" }),
    ).toBeVisible();
    await expect(
      gate.getByRole("button", { name: "Switch to Landscape" }),
    ).toHaveCount(0);
    await expect(
      gate.getByText(/Portrait mode is locked/i),
    ).toHaveCount(0);
    const backToLoginBtn = gate.getByRole("button", { name: "Back to login" });
    await expect(backToLoginBtn).toBeVisible();

    const content = page.getByTestId("landscape-gate-content");
    await expect(content).toHaveAttribute("inert", "");
    await expect(content).toHaveAttribute("aria-hidden", "true");

    await backToLoginBtn.click();
    await expect(page).toHaveURL(/\/login$/, { timeout: 15_000 });
  });

  test("keeps /gm/* and /codex unblocked in portrait, fits 390px cleanly, opens GM modals, and supports Open Save Slots -> Back to login", async ({
    page,
  }) => {
    test.slow();
    await loginAs(page, "gm@pathawakening.demo", "Master1234!");
    await expect(page).toHaveURL(/\/gm$/, { timeout: 15_000 });

    const gmRoutes = [
      "/gm",
      "/gm/items",
      "/gm/quests",
      "/gm/dialogues",
      "/gm/cutscene",
      "/gm/monsters",
      "/gm/pathways",
      "/gm/players",
      "/codex",
    ];

    for (const route of gmRoutes) {
      await page.goto(route);
      await expect(page.getByTestId("landscape-gate-overlay")).toHaveCount(0);
      await expectNoHorizontalOverflow(page);

      if (route.startsWith("/gm")) {
        const mainBox = await page.getByRole("main").boundingBox();
        expect(mainBox).not.toBeNull();
        expect(mainBox!.height).toBeGreaterThan(400);
      } else {
        await expect(
          page.getByRole("heading", { name: "World Encyclopedia (Codex)" }),
        ).toBeVisible();
      }
    }

    // Open Add New Item modal on /gm/items and verify dialog fits inside 390x844
    await page.goto("/gm/items");
    await page.getByRole("button", { name: "Add New Item" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expectWithinViewport(dialog, { width: 390, height: 844 });
    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(dialog).toHaveCount(0);

    // From /gm, click Open Save Slots -> unified LandscapeGate activates with Back to login
    await page.goto("/gm");
    await page.getByRole("link", { name: "Open Save Slots" }).click();
    await expect(page).toHaveURL(/\/saves$/, { timeout: 15_000 });

    const gate = page.getByTestId("landscape-gate-overlay");
    await expect(gate).toBeVisible();
    await expect(
      gate.getByRole("button", { name: "Switch to Landscape" }),
    ).toHaveCount(0);
    await expect(
      gate.getByText(/Portrait mode is locked/i),
    ).toHaveCount(0);
    const backToLoginBtn = gate.getByRole("button", { name: "Back to login" });
    await expect(backToLoginBtn).toBeVisible();

    await backToLoginBtn.click();
    await expect(page).toHaveURL(/\/login$/, { timeout: 15_000 });
    await expect(page.getByTestId("landscape-gate-overlay")).toBeHidden();
  });
});

test.describe("Mobile Landscape (844x390) @mobile-landscape", () => {
  test.describe.configure({ mode: "serial" });

  const viewport = { width: 844, height: 390 };

  test("displays 5 save scrolls, Touch Controls, collapsed GmIngameBar, and all 5 game modals inside 844x390", async ({
    page,
  }) => {
    test.slow();

    const { hudHeader } = await enterGmLandscapeSave(page, viewport);
    await expect(page.getByTestId("landscape-gate-overlay")).toHaveCount(0);

    const statusPanel = hudHeader.locator("[data-slot='game-panel']").first();
    const topRightControls = page.getByTestId("hud-top-right-controls");
    const statusBox = await expectWithinViewport(statusPanel, viewport);
    const rightControlsBox = await expectWithinViewport(topRightControls, viewport);
    expect(boxesOverlap(statusBox, rightControlsBox)).toBe(false);

    const touchControls = page.getByRole("group", {
      name: "Mobile touch controls",
    });
    await expect(touchControls).toBeVisible();
    const joystickBox = await expectWithinViewport(
      touchControls.getByRole("application", { name: "Movement joystick" }),
      viewport,
    );
    const attackBox = await expectWithinViewport(
      touchControls.getByRole("button", { name: "Attack (J)" }),
      viewport,
    );
    const skillBox = await expectWithinViewport(
      touchControls.getByRole("button", { name: "Pathway Skill (K)" }),
      viewport,
    );
    const dashBox = await expectWithinViewport(
      touchControls.getByRole("button", { name: "Dash (Space)" }),
      viewport,
    );
    expect(boxesOverlap(joystickBox, attackBox)).toBe(false);

    const gmBarWrapper = page.getByTestId("gm-ingame-bar-wrapper");
    const gmBarBox = await expectWithinViewport(gmBarWrapper, viewport);
    await expect(
      gmBarWrapper.getByRole("button", { name: "Expand GM Test toolbar" }),
    ).toBeVisible();
    await expect(
      gmBarWrapper.getByText("Teleport Across 5 Regions"),
    ).toHaveCount(0);
    expect(boxesOverlap(gmBarBox, attackBox)).toBe(false);
    expect(boxesOverlap(gmBarBox, skillBox)).toBe(false);
    expect(boxesOverlap(gmBarBox, dashBox)).toBe(false);

    // Force a map transition into Shivering Candle first so the player heals to full HP
    // and resets to PlayerSpawn (432, 368) away from monsters before opening modals.
    const reviveBtnBeforeReset = page.getByRole("button", { name: /COME BACK/i });
    if (await reviveBtnBeforeReset.isVisible()) {
      await reviveBtnBeforeReset.click();
      await expect(
        page.getByRole("alertdialog", { name: "You Have Fallen" }),
      ).toHaveCount(0, { timeout: 15_000 });
    }
    await gmBarWrapper
      .getByRole("button", { name: "Expand GM Test toolbar" })
      .click();
    await gmBarWrapper.getByRole("button", { name: "Lv.20" }).click();
    await expect(gmBarWrapper.getByRole("status")).toContainText("Lv.20", {
      timeout: 10_000,
    });
    if (await hudHeader.getByText("Shivering Candle").isVisible()) {
      await gmBarWrapper
        .getByRole("button", { name: "East Late-Night Woods" })
        .click();
      await expect(gmBarWrapper.getByRole("status")).toContainText(
        "East Late-Night Woods",
        { timeout: 10_000 },
      );
    }
    await gmBarWrapper
      .getByRole("button", { name: "Shivering Candle" })
      .click();
    await expect(gmBarWrapper.getByRole("status")).toContainText(
      "Shivering Candle",
      { timeout: 10_000 },
    );
    await gmBarWrapper
      .getByRole("button", { name: "Collapse GM Test toolbar" })
      .click();
    await page.evaluate(() => {
      (document.activeElement as HTMLElement | null)?.blur?.();
    });

    // Open & close Inventory, Quest, Map, and Codex modals verifying buttons stay in 844x390
    for (const buttonName of [
      /Open Equipment and Inventory/i,
      /Open Quest Log/i,
      /Open World Map/i,
      /Open World Codex/i,
    ]) {
      await hudHeader.getByRole("button", { name: buttonName }).click();
      const modal = page.getByRole("dialog");
      await expectWithinViewport(modal, viewport);
      const closeBtn = modal.getByRole("button", { name: "Close" }).first();
      await expectWithinViewport(closeBtn, viewport);
      await closeBtn.click();
      await expect(modal).toHaveCount(0);
    }

    await expect(touchControls.getByRole("button", { name: /Interact/i })).toHaveCount(
      0,
    );

    const dialogueDialog = page.getByRole("dialog");

    // Walk south on the open stone road to Healer Bloomer's Y (480px vs 368px spawn),
    // stopping X travel around her column (368px) before adjusting Y/X so any FPS jitter still finds her.
    await page.keyboard.down("ArrowDown");
    await page.waitForTimeout(1_500);
    await page.keyboard.up("ArrowDown");

    const walkUntilDialogue = async (key: string, maxSteps: number) => {
      await page.keyboard.down(key);
      try {
        for (let step = 0; step < maxSteps; step++) {
          await page.keyboard.press("e");
          if (await dialogueDialog.isVisible()) {
            return true;
          }
          await page.waitForTimeout(150);
        }
        await page.keyboard.press("e");
        return await dialogueDialog.isVisible();
      } finally {
        await page.keyboard.up(key);
      }
    };

    if (!(await walkUntilDialogue("ArrowLeft", 7))) {
      if (!(await walkUntilDialogue("ArrowDown", 10))) {
        if (!(await walkUntilDialogue("ArrowLeft", 8))) {
          await walkUntilDialogue("ArrowRight", 16);
        }
      }
    }
    await expectWithinViewport(dialogueDialog, viewport);
    const skipTypingBtn = dialogueDialog.getByRole("button", {
      name: /Skip Typing/i,
    });
    if (await skipTypingBtn.isVisible()) {
      await skipTypingBtn.click();
    }
    const openApothecaryBtn = dialogueDialog.getByRole("button", {
      name: "Open Apothecary",
    });
    await expectWithinViewport(openApothecaryBtn, viewport);
    await openApothecaryBtn.click();

    const shopDialog = page.getByRole("dialog");
    await expect(
      shopDialog.getByRole("heading", { name: /Bloomer's Apothecary/i }),
    ).toBeVisible();
    await expectWithinViewport(shopDialog, viewport);
    const shopCloseBtn = shopDialog.getByRole("button", { name: "Close" }).first();
    await expectWithinViewport(shopCloseBtn, viewport);
    await shopCloseBtn.click();
    await expect(shopDialog).toHaveCount(0);
  });

  test("renders Active Boss Health bar without overlapping HUD controls in mobile landscape", async ({
    page,
  }) => {
    test.slow();

    const { hudHeader, createdFreshSlot, chosenSlotRoman } =
      await enterGmLandscapeSave(page, viewport);
    const statusPanel = hudHeader.locator("[data-slot='game-panel']").first();
    const topRightControls = page.getByTestId("hud-top-right-controls");
    const statusBox = await expectWithinViewport(statusPanel, viewport);

    const gmBarWrapper = page.getByTestId("gm-ingame-bar-wrapper");
    await gmBarWrapper
      .getByRole("button", { name: "Expand GM Test toolbar" })
      .click();
    await gmBarWrapper.getByRole("button", { name: "Lv.20" }).click();
    await expect(gmBarWrapper.getByRole("status")).toContainText("Lv.20", {
      timeout: 10_000,
    });
    if (await hudHeader.getByText("Ancient Temple").isVisible()) {
      await gmBarWrapper
        .getByRole("button", { name: "Shivering Candle" })
        .click();
      await expect(gmBarWrapper.getByRole("status")).toContainText(
        "Shivering Candle",
        { timeout: 10_000 },
      );
    }

    if (await hudHeader.getByText("Unawakened").isVisible()) {
      // Ensure we are at Shivering Candle spawn (432, 368) directly south of Village Elder (448, 208)
      if (!(await hudHeader.getByText("Shivering Candle").isVisible())) {
        await gmBarWrapper
          .getByRole("button", { name: "Shivering Candle" })
          .click();
        await expect(gmBarWrapper.getByRole("status")).toContainText(
          "Shivering Candle",
          { timeout: 10_000 },
        );
      }
      await gmBarWrapper
        .getByRole("button", { name: "Collapse GM Test toolbar" })
        .click();
      await page.evaluate(() => {
        (document.activeElement as HTMLElement | null)?.blur?.();
      });

      const dialogueDialog = page.getByRole("dialog");
      await page.keyboard.down("ArrowUp");
      try {
        for (let step = 0; step < 16; step++) {
          await page.keyboard.press("KeyE");
          if (await dialogueDialog.isVisible()) {
            break;
          }
          await page.waitForTimeout(200);
        }
      } finally {
        await page.keyboard.up("ArrowUp");
      }
      await expect(dialogueDialog).toBeVisible({ timeout: 5_000 });

      for (let i = 0; i < 6; i++) {
        const skipBtn = dialogueDialog.getByRole("button", {
          name: /Skip Typing/i,
        });
        if (await skipBtn.isVisible()) {
          await skipBtn.click();
        }
        const chooseBtn = dialogueDialog.getByRole("button", {
          name: /Choose Pathway Spark/i,
        });
        if (await chooseBtn.isVisible()) {
          await chooseBtn.click();
          break;
        }
        const nextBtn = dialogueDialog.getByRole("button", { name: /^Next$/i });
        if (await nextBtn.isVisible()) {
          await nextBtn.click();
        }
      }

      const pathwayModal = page.getByRole("dialog", {
        name: /Awaken Your Pathway Spark/i,
      });
      await expect(pathwayModal).toBeVisible({ timeout: 5_000 });
      await pathwayModal.getByRole("radio", { name: /Aquamus/i }).click();
      const confirmAwakenBtn = pathwayModal.getByRole("button", {
        name: /Confirm Awakening/i,
      });
      await confirmAwakenBtn.scrollIntoViewIfNeeded();
      await confirmAwakenBtn.click();
      await expect(hudHeader.getByText(/Aquamus/i)).toBeVisible({
        timeout: 15_000,
      });

      const postDialogueClose = page
        .getByRole("dialog")
        .getByRole("button", { name: /Close dialog/i });
      if (await postDialogueClose.isVisible().catch(() => false)) {
        await postDialogueClose.click();
      }
      await expect(page.getByRole("dialog")).toHaveCount(0, {
        timeout: 10_000,
      });

      await gmBarWrapper
        .getByRole("button", { name: "Expand GM Test toolbar" })
        .click();
    }

    await gmBarWrapper.getByRole("button", { name: "Ancient Temple" }).click();
    await expect(gmBarWrapper.getByRole("status")).toContainText(
      "Ancient Temple",
      { timeout: 10_000 },
    );
    await gmBarWrapper
      .getByRole("button", { name: "Collapse GM Test toolbar" })
      .click();
    await page.evaluate(() => {
      (document.activeElement as HTMLElement | null)?.blur?.();
    });

    await page.waitForTimeout(300);

    const bossBarRegion = page.getByRole("region", {
      name: "Active Boss Health",
    });
    const reviveBtn = page.getByRole("button", { name: /COME BACK/i });
    const deathDialog = page.getByRole("alertdialog", {
      name: "You Have Fallen",
    });
    const tideStepBtn = page.getByRole("button", {
      name: "Pathway Skill 3 (I)",
    });

    const activateTideStep = async () => {
      if (await tideStepBtn.isEnabled().catch(() => false)) {
        await page.keyboard.press("KeyI");
        await expect(tideStepBtn).toBeDisabled({ timeout: 3_000 }).catch(() => {});
      }
    };

    const walkLeftUntilBoss = async (maxSteps: number) => {
      await page.keyboard.down("ArrowLeft");
      try {
        for (let step = 0; step < maxSteps; step++) {
          if (await bossBarRegion.isVisible()) {
            return true;
          }
          if (await reviveBtn.isVisible()) {
            return false;
          }
          if (step % 4 === 0) {
            await page.keyboard.press("KeyI");
          }
          // Fire Aquamus Energy Slash (13 mana, piercing 210px) sparingly to launch blockers while reserving mana for Tide Step
          if (step % 4 === 1) {
            await page.keyboard.press("KeyK");
          }
          await page.waitForTimeout(420);
        }
        return await bossBarRegion.isVisible();
      } finally {
        await page.keyboard.up("ArrowLeft");
      }
    };

    const traverseToWarlordz = async () => {
      // Ensure Tide Step (144.3 px/s) is active before moving down so ArrowDown(340ms) shifts
      // +49px from PlayerSpawn y=272 to y ≈ 321 (right inside open corridor 304..322, max cushion against upward hit knockback).
      await activateTideStep();
      await page.keyboard.down("ArrowDown");
      await page.waitForTimeout(340);
      await page.keyboard.up("ArrowDown");

      if (await walkLeftUntilBoss(22)) {
        return true;
      }
      if (await reviveBtn.isVisible()) {
        return false;
      }

      // Fallback 1: if knocked up onto Zone 2 roof (row 17) or Zone 3 pillar (row 17..18), wait for Tide Step, slash clear, step back, and drop to row 19..20
      await expect(tideStepBtn).toBeEnabled({ timeout: 4_000 }).catch(() => {});
      await page.keyboard.press("KeyK");
      await activateTideStep();
      await page.keyboard.down("ArrowRight");
      await page.waitForTimeout(260);
      await page.keyboard.up("ArrowRight");
      await page.keyboard.down("ArrowDown");
      await page.waitForTimeout(340);
      await page.keyboard.up("ArrowDown");
      if (await walkLeftUntilBoss(18)) {
        return true;
      }
      if (await reviveBtn.isVisible()) {
        return false;
      }

      // Fallback 2: if slipped to row 21 south wall (y ≈ 336+), step back & nudge up into row 19..20
      await expect(tideStepBtn).toBeEnabled({ timeout: 4_000 }).catch(() => {});
      await activateTideStep();
      await page.keyboard.down("ArrowRight");
      await page.waitForTimeout(260);
      await page.keyboard.up("ArrowRight");
      await page.keyboard.down("ArrowUp");
      await page.waitForTimeout(240);
      await page.keyboard.up("ArrowUp");
      return await walkLeftUntilBoss(16);
    };

    for (let attempt = 0; attempt < 2; attempt++) {
      if (await traverseToWarlordz()) {
        break;
      }
      if (attempt === 0) {
        if (await reviveBtn.isVisible()) {
          await reviveBtn.click();
          await expect(deathDialog).toHaveCount(0, { timeout: 15_000 });
        }
        await gmBarWrapper
          .getByRole("button", { name: "Expand GM Test toolbar" })
          .click();
        await gmBarWrapper.getByRole("button", { name: "Lv.20" }).click();
        await expect(gmBarWrapper.getByRole("status")).toContainText("Lv.20", {
          timeout: 10_000,
        });
        await gmBarWrapper
          .getByRole("button", { name: "Shivering Candle" })
          .click();
        await expect(gmBarWrapper.getByRole("status")).toContainText(
          "Shivering Candle",
          { timeout: 10_000 },
        );
        await gmBarWrapper
          .getByRole("button", { name: "Ancient Temple" })
          .click();
        await expect(gmBarWrapper.getByRole("status")).toContainText(
          "Ancient Temple",
          { timeout: 10_000 },
        );
        await gmBarWrapper
          .getByRole("button", { name: "Collapse GM Test toolbar" })
          .click();
        await page.evaluate(() => {
          (document.activeElement as HTMLElement | null)?.blur?.();
        });
        await page.waitForTimeout(400);
      }
    }
    await expect(bossBarRegion).toBeVisible({ timeout: 5_000 });

    const bossPanel = bossBarRegion.locator("[data-slot='game-panel']").first();
    const bossBox = await expectWithinViewport(bossPanel, viewport);
    expect(boxesOverlap(bossBox, statusBox)).toBe(false);
    const rightControlItems = topRightControls.locator(
      "button, a, [data-slot='game-ribbon-title']",
    );
    const rightItemCount = await rightControlItems.count();
    expect(rightItemCount).toBeGreaterThanOrEqual(7);
    for (let i = 0; i < rightItemCount; i++) {
      const item = rightControlItems.nth(i);
      if (await item.isVisible()) {
        const itemBox = await item.boundingBox();
        expect(itemBox).not.toBeNull();
        expect(boxesOverlap(bossBox, itemBox!)).toBe(false);
      }
    }

    // Revive or return to Shivering Candle cleanly before exiting
    if (await reviveBtn.isVisible()) {
      await reviveBtn.click();
      await expect(deathDialog).toHaveCount(0, { timeout: 15_000 });
    } else {
      await gmBarWrapper
        .getByRole("button", { name: "Expand GM Test toolbar" })
        .click({ timeout: 5_000 })
        .catch(() => {});
      await gmBarWrapper
        .getByRole("button", { name: "Shivering Candle" })
        .click({ timeout: 5_000 })
        .catch(() => {});
      if (await reviveBtn.isVisible()) {
        await reviveBtn.click();
        await expect(deathDialog).toHaveCount(0, { timeout: 15_000 });
      } else {
        await expect(gmBarWrapper.getByRole("status")).toContainText(
          "Shivering Candle",
          { timeout: 10_000 },
        );
      }
    }

    await hudHeader.getByRole("link", { name: "Exit to Save Slots" }).click();
    await expect(page).toHaveURL(/\/saves$/, { timeout: 15_000 });

    if (createdFreshSlot) {
      const backToSavesBtn = page.getByRole("button", {
        name: "Back to Save Slots",
      });
      if (await backToSavesBtn.isVisible()) {
        await backToSavesBtn.click();
      }
      const deleteBtn = page.getByRole("button", {
        name: `Delete Save ${chosenSlotRoman}`,
      });
      await expect(deleteBtn).toBeVisible({ timeout: 10_000 });
      await deleteBtn.click();
      const confirmDeleteBtn = page.getByRole("button", {
        name: "Confirm Delete Save",
      });
      await expectWithinViewport(confirmDeleteBtn, viewport);
      await confirmDeleteBtn.click();
      await expect(
        page.getByRole("button", {
          name: new RegExp(`^Select Save ${chosenSlotRoman} \\(Empty\\)$`, "i"),
        }),
      ).toBeVisible({ timeout: 15_000 });
    }
  });
});
