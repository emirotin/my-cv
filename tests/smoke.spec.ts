import { expect, type Page, test } from "@playwright/test";

const contactText = "Email: emirotin@gmail.com\nSubject: From CV";
const runsAgainstPreview = process.env.PLAYWRIGHT_SERVER === "preview";

async function expectTerminalMenuReady(page: Page) {
  const rows = page.locator(".xterm-rows");

  await expect(rows).toContainText("Welcome to Eugene Mirotin's interactive CV terminal.");
  await expect(rows).toContainText("> 1. See CV");
  await expect(rows).toContainText("2. Send email");
  await expect(rows).toContainText("3. Try the in-browser AI demo");

  return rows;
}

test("cv route returns server-rendered html", async ({ page }) => {
  // Fetched separately: a Vite dev reload can discard the body of the page's own response.
  const response = await page.request.get("/cv");
  expect(response.ok()).toBe(true);
  expect(await response.text()).toContain("<h1");

  await page.goto("/cv");
  await expect(page.getByRole("heading", { exact: true, name: "Eugene Mirotin" })).toBeVisible();
  await expect(page.getByText("Staff Software Engineer")).toBeVisible();
  await expect(page.locator('a[href^="mailto:"]')).toHaveCount(0);

  const downloadLink = page
    .locator('a[download="eugene_mirotin_cv.pdf"]')
    .filter({ hasText: "Download PDF" });
  await expect(downloadLink).toBeVisible();
  await expect(downloadLink).toHaveAttribute("download", "eugene_mirotin_cv.pdf");
  await expect(downloadLink).toHaveAttribute("href", /eugene_mirotin_cv.*\.pdf/);
});

test("client navigation to cv route renders cv contents @prod", async ({ page }) => {
  await page.goto("/?noai=1");
  await page.getByRole("button", { exact: true, name: "CV" }).click();

  await expect(page).toHaveURL(/\/cv$/);
  await expect(page.getByRole("heading", { exact: true, name: "Eugene Mirotin" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "CV sections" })).toContainText("Profile");
});

test("unknown route renders the app not found page", async ({ page }) => {
  await page.goto("/missing-route");

  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await expect(page.getByText("This site does not have a page")).toBeVisible();
  await expect(page.getByRole("button", { name: "Assistant" })).toBeVisible();
  await expect(page.locator("p").filter({ hasText: "Not Found" })).toHaveCount(0);
});

test("terminal runs the ASCII portrait startup program and shows the assistant menu", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Eugene Mirotin CV" })).toBeVisible();
  await expect(page.getByTestId("recruiter-terminal")).toBeVisible();
  await expect(page.locator(".xterm")).toBeVisible();
  const rows = await expectTerminalMenuReady(page);
  await expect(rows).not.toContainText("program exited 0");

  const downloadLink = page
    .locator('a[download="eugene_mirotin_cv.pdf"]')
    .filter({ hasText: "Download PDF" });
  await expect(downloadLink).toBeVisible();
  await expect(downloadLink).toHaveAttribute("download", "eugene_mirotin_cv.pdf");
  await expect(downloadLink).toHaveAttribute("href", /eugene_mirotin_cv.*\.pdf/);
});

test("home page reserves the scrollbar gutter while the terminal fills", async ({ page }) => {
  await page.setViewportSize({ height: 900, width: 1280 });
  await page.goto("/");

  const initialWidth = await page.evaluate(() => document.documentElement.clientWidth);
  await page.evaluate(() => {
    const widths: Array<number> = [];
    let sampleCount = 0;

    function sampleClientWidth() {
      widths.push(document.documentElement.clientWidth);
      sampleCount += 1;

      if (sampleCount < 120) {
        window.requestAnimationFrame(sampleClientWidth);
      }
    }

    Object.assign(window, { __documentClientWidths: widths });
    window.requestAnimationFrame(sampleClientWidth);
  });

  await expect(page.locator(".xterm")).toBeVisible();
  await expectTerminalMenuReady(page);

  const metrics = await page.evaluate(() => ({
    finalWidth: document.documentElement.clientWidth,
    scrollbarGutter: window
      .getComputedStyle(document.documentElement)
      .getPropertyValue("scrollbar-gutter"),
    sampledWidths: (
      (window as Window & { __documentClientWidths?: Array<number> }).__documentClientWidths ?? []
    ).filter((width) => width > 0),
  }));

  expect(metrics.scrollbarGutter).toBe("stable");
  expect(metrics.finalWidth).toBe(initialWidth);
  expect(new Set(metrics.sampledWidths).size).toBe(1);
});

test("desktop assistant terminal follows the right column height", async ({ page }) => {
  await page.setViewportSize({ height: 900, width: 1280 });
  await page.goto("/?noai=1");
  await expect(page.locator(".xterm")).toBeVisible();

  const heights = await page.evaluate(() => {
    const terminal = document.querySelector<HTMLElement>('[data-testid="recruiter-terminal"]');
    const sidebar = document.querySelector<HTMLElement>("aside");
    const sidebarCards = Array.from(
      document.querySelectorAll<HTMLElement>('aside > [data-slot="card"]'),
    );

    const firstCard = sidebarCards[0];
    const lastCard = sidebarCards.at(-1) ?? firstCard;

    if (!terminal || !sidebar || !firstCard || !lastCard) {
      throw new Error("Home layout elements were not rendered.");
    }

    const terminalBox = terminal.getBoundingClientRect();
    const sidebarBox = sidebar.getBoundingClientRect();
    const firstCardBox = firstCard.getBoundingClientRect();
    const lastCardBox = lastCard.getBoundingClientRect();

    return {
      sidebar: sidebarBox.height,
      sidebarContent: lastCardBox.bottom - firstCardBox.top,
      terminal: terminalBox.height,
    };
  });

  expect(Math.abs(heights.terminal - heights.sidebarContent)).toBeLessThanOrEqual(2);
  expect(Math.abs(heights.sidebar - heights.sidebarContent)).toBeLessThanOrEqual(2);
});

test("mobile assistant terminal uses a portrait that fits the narrow xterm surface", async ({
  page,
}) => {
  await page.setViewportSize({ height: 800, width: 375 });
  await page.goto("/?noai=1");
  await page.waitForSelector(".xterm");

  const initialMetrics = await page.evaluate(() => {
    const terminal = document
      .querySelector<HTMLElement>('[data-testid="recruiter-terminal"]')
      ?.getBoundingClientRect();
    const xterm = document.querySelector<HTMLElement>(".xterm")?.getBoundingClientRect();
    const screen = document.querySelector<HTMLElement>(".xterm-screen")?.getBoundingClientRect();

    return {
      clientWidth: document.documentElement.clientWidth,
      screenRight: screen?.right ?? 0,
      scrollWidth: document.documentElement.scrollWidth,
      terminalRight: terminal?.right ?? 0,
      xtermRight: xterm?.right ?? 0,
    };
  });

  expect(initialMetrics.scrollWidth).toBe(initialMetrics.clientWidth);
  expect(initialMetrics.terminalRight).toBeLessThanOrEqual(initialMetrics.clientWidth);
  expect(initialMetrics.xtermRight).toBeLessThanOrEqual(initialMetrics.clientWidth);
  expect(initialMetrics.screenRight).toBeLessThanOrEqual(initialMetrics.clientWidth);

  const rows = page.locator(".xterm-rows");
  await expectTerminalMenuReady(page);
  await expect(rows).toContainText("$ ascii-portrait --matrix 37x16");
  await expect(rows).not.toContainText("program exited 0");

  const metrics = await page.evaluate(() => {
    const xterm = document.querySelector<HTMLElement>(".xterm");
    const screen = document.querySelector<HTMLElement>(".xterm-screen");
    const textarea = document.querySelector<HTMLElement>(".xterm-helper-textarea");

    if (!xterm || !screen || !textarea) {
      throw new Error("Terminal measurement elements were not rendered.");
    }

    const cellWidth = textarea.getBoundingClientRect().width;
    const screenWidth = screen.getBoundingClientRect().width;

    return {
      cellWidth,
      cols: Math.floor(screenWidth / cellWidth),
      paddingRight: window.getComputedStyle(xterm).paddingRight,
      portraitPixelWidth: 37 * cellWidth,
      screenWidth,
    };
  });

  expect(metrics.paddingRight).toBe("0px");
  expect(metrics.cols).toBeGreaterThanOrEqual(37);
  expect(metrics.portraitPixelWidth).toBeLessThanOrEqual(metrics.screenWidth + 0.5);
});

test("contact button copies plain contact details", async ({ page }) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);

  await page.goto("/");
  await expect(page.locator('a[href^="mailto:"]')).toHaveCount(0);
  await expect(page.locator(".xterm")).toBeVisible();
  await page.getByRole("button", { name: "Copy email contact details" }).click();

  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(contactText);
  await expect(page.getByRole("button", { name: "Copied email contact details" })).toBeVisible();
});

test("terminal menu numeric choice 1 navigates to the cv route", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".xterm")).toBeVisible();
  await expectTerminalMenuReady(page);
  await page.getByTestId("recruiter-terminal").click();
  await page.keyboard.press("1");

  await expect(page).toHaveURL(/\/cv$/);
  await expect(page.getByRole("heading", { exact: true, name: "Eugene Mirotin" })).toBeVisible();
});

test("terminal menu numeric choice 2 prints contact details", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".xterm")).toBeVisible();
  await expectTerminalMenuReady(page);
  await page.getByTestId("recruiter-terminal").click();
  await page.keyboard.press("2");

  const rows = page.locator(".xterm-rows");
  await expect(rows).toContainText("Email Eugene:");
  await expect(rows).toContainText("Email: emirotin@gmail.com");
  await expect(rows).toContainText("Subject: From CV");
});

test("terminal menu arrow selection can print contact details", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".xterm")).toBeVisible();
  await expectTerminalMenuReady(page);
  await page.getByTestId("recruiter-terminal").click();
  await page.keyboard.press("ArrowDown");
  await expect(page.locator(".xterm-rows")).toContainText("> 2. Send email");
  await page.keyboard.press("Enter");

  const rows = page.locator(".xterm-rows");
  await expect(rows).toContainText("Email Eugene:");
  await expect(rows).toContainText("Email: emirotin@gmail.com");
  await expect(rows).toContainText("Subject: From CV");
});

test("mobile terminal arrow selection does not duplicate the menu heading", async ({ page }) => {
  await page.setViewportSize({ height: 800, width: 375 });
  await page.goto("/?noai=1");
  await expect(page.locator(".xterm")).toBeVisible();
  await expectTerminalMenuReady(page);
  await page.getByTestId("recruiter-terminal").click();

  await page.keyboard.press("ArrowDown");
  await expect(page.locator(".xterm-rows")).toContainText("> 2. Send email");
  await page.keyboard.press("ArrowDown");
  await expect(page.locator(".xterm-rows")).toContainText("> 3. Try the in-browser AI demo");
  await page.keyboard.press("ArrowUp");
  await expect(page.locator(".xterm-rows")).toContainText("> 2. Send email");

  const terminalText = await page.locator(".xterm-rows").innerText();
  expect(terminalText.match(/Choose an option:/g) ?? []).toHaveLength(1);
});

test("terminal menu mouse click can print contact details", async ({ page }) => {
  await page.setViewportSize({ height: 900, width: 1280 });
  await page.goto("/");
  await expect(page.locator(".xterm")).toBeVisible();
  await expectTerminalMenuReady(page);
  const optionBox = await page.getByText("2. Send email").boundingBox();
  expect(optionBox).not.toBeNull();

  const clickX = optionBox!.x + optionBox!.width / 2;
  const clickY = optionBox!.y + optionBox!.height / 2;
  await page.mouse.move(clickX, clickY);
  await page.mouse.click(clickX, clickY);

  const rows = page.locator(".xterm-rows");
  await expect(rows).toContainText("Email Eugene:");
  await expect(rows).toContainText("Email: emirotin@gmail.com");
  await expect(rows).toContainText("Subject: From CV");
});

test.describe("assistant terminal integration", () => {
  test("assistant does not show the prompt before model status resolves", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window.navigator, "gpu", {
        configurable: true,
        value: undefined,
      });
    });

    await page.goto("/");
    await expect(page.locator(".xterm")).toBeVisible();
    await expectTerminalMenuReady(page);
    await page.getByTestId("recruiter-terminal").click();
    await page.keyboard.press("3");

    const rows = page.locator(".xterm-rows");
    await expect(rows).toContainText("WebGPU is not available");
    await expect(rows).toContainText("recruiter>");

    const terminalText = await rows.innerText();
    expect(terminalText.indexOf("WebGPU is not available")).toBeGreaterThan(-1);
    expect(terminalText.indexOf("recruiter>")).toBeGreaterThan(
      terminalText.indexOf("WebGPU is not available"),
    );
  });

  test("assistant falls back when WebGPU storage-buffer limit is too low", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window.navigator, "gpu", {
        configurable: true,
        value: {
          requestAdapter: async () => ({
            limits: {
              maxStorageBuffersPerShaderStage: 8,
            },
          }),
        },
      });
    });

    await page.goto("/");
    await expect(page.locator(".xterm")).toBeVisible();
    await expectTerminalMenuReady(page);
    await page.getByTestId("recruiter-terminal").click();
    await page.keyboard.press("3");

    const rows = page.locator(".xterm-rows");
    await expect(rows).toContainText("storage buffers per shader stage");
    await expect(rows).toContainText("plain search, not an AI model");
    await expect(rows).toContainText("recruiter>");
  });

  for (const width of [1280, 390]) {
    test(`demo explains itself and asks before downloading at ${width}px`, async ({ page }) => {
      const modelRequests: Array<string> = [];
      page.on("request", (request) => {
        if (/huggingface|webllm\.worker/.test(request.url())) {
          modelRequests.push(request.url());
        }
      });
      await page.addInitScript(() => {
        Object.defineProperty(window.navigator, "gpu", {
          configurable: true,
          value: {
            requestAdapter: async () => ({
              features: new Set(["shader-f16"]),
              limits: { maxStorageBuffersPerShaderStage: 10 },
            }),
          },
        });
      });
      await page.setViewportSize({ height: 1000, width });

      await page.goto("/");
      const rows = await expectTerminalMenuReady(page);
      await page.getByTestId("recruiter-terminal").click();
      await page.keyboard.press("3");
      await expect(rows).toContainText("In-browser AI demo");
      await expect(rows).toContainText("1.4 GB download");

      // One row per option keeps them tappable.
      const downloadOption = rows.locator("> div", { hasText: "> 1. Download and start (1.4 GB)" });
      await expect(downloadOption).toHaveCount(1);

      // Earlier menus stay on screen, so check that the new one is drawn below them.
      await page.keyboard.press("3");
      await expect(rows).toContainText(/> 3\. Back[\s\S]*> 3\. Try the in-browser AI demo/);
      await page.waitForTimeout(100);
      await page.keyboard.press("3");
      await expect(downloadOption).toHaveCount(1);

      const option = rows.locator("> div", { hasText: "2. Search the CV instead" }).last();
      const optionBox = await option.boundingBox();
      expect(optionBox).not.toBeNull();
      await page.mouse.click(optionBox!.x + 60, optionBox!.y + optionBox!.height / 2);
      await expect(rows).toContainText("plain search, not an AI model");
      await expect(rows).toContainText("recruiter>");
      await page.keyboard.type("Does he have Temporal experience?");
      await page.keyboard.press("Enter");
      await expect(rows).toContainText("From the CV:");
      await expect(rows).toContainText("Temporal workflows");
      expect(modelRequests).toEqual([]);
    });
  }

  test("send_email tool prints plain contact details", async ({ page }) => {
    await page.goto("/?noai=1");
    await expect(page.locator(".xterm")).toBeVisible();
    await expectTerminalMenuReady(page);
    await page.getByTestId("recruiter-terminal").click();
    await page.keyboard.press("3");
    await expect(page.locator(".xterm-rows")).toContainText("recruiter>");
    await page.keyboard.type("email");
    await page.keyboard.press("Enter");

    const rows = page.locator(".xterm-rows");
    await expect(rows).toContainText("Email Eugene:");
    await expect(rows).toContainText("Email: emirotin@gmail.com");
    await expect(rows).toContainText("Subject: From CV");
  });

  test("natural contact request prints plain contact details without waiting for the model", async ({
    page,
  }) => {
    await page.goto("/?noai=1");
    await expect(page.locator(".xterm")).toBeVisible();
    await expectTerminalMenuReady(page);
    await page.getByTestId("recruiter-terminal").click();
    await page.keyboard.press("3");
    await expect(page.locator(".xterm-rows")).toContainText("recruiter>");
    await page.keyboard.type("how can I contact him?");
    await page.keyboard.press("Enter");

    const rows = page.locator(".xterm-rows");
    await expect(rows).toContainText("Email Eugene:");
    await expect(rows).toContainText("Email: emirotin@gmail.com");
    await expect(rows).toContainText("Subject: From CV");
  });
});

test("eval page renders copyable report without auto-running in manual mode", async ({ page }) => {
  test.skip(runsAgainstPreview, "eval route is local dev only");

  await page.goto("/eval?manual=1");
  await expect(page.getByRole("heading", { name: "CV Assistant Model Evaluation" })).toBeVisible();
  await expect(
    page.locator("label").filter({ hasText: "Current: MiniCPM5 2B q4f16" }),
  ).toBeVisible();
  await expect(page.locator("textarea")).toContainText("WebLLM CV Assistant Eval");
});

test("eval page is unavailable outside local dev @prod", async ({ page }) => {
  test.skip(!runsAgainstPreview, "production preview only");

  const response = await page.goto("/eval?manual=1");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "CV Assistant Model Evaluation" })).toHaveCount(0);
});
