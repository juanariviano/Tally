import { expect, test } from "@playwright/test";
import { safeNext } from "../src/lib/safe-next";

test("tujuan setelah masuk tetap di dalam Tally", () => {
  expect(safeNext("/groups/contoh/settle?status=pending#transfer")).toBe("/groups/contoh/settle?status=pending#transfer");
  expect(safeNext("/groups/contoh/../baru")).toBe("/groups/baru");
  expect(safeNext("https://example.com/masuk")).toBe("/groups");
  expect(safeNext(null)).toBe("/groups");
});

test("halaman utama merespons preferensi sistem dan mengirim CSP serta manifest", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  const response = await page.goto("/");
  expect(response?.ok()).toBe(true);
  expect(response?.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("main")).toBeVisible();

  const manifest = await page.request.get("/manifest.webmanifest");
  expect(manifest.ok()).toBe(true);
  expect(await manifest.json()).toMatchObject({ id: "/groups", start_url: "/groups", display: "standalone" });
});

test("menu hamburger landing membuka ruang untuk tautan dan menutup saat pindah bagian", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");

  const header = page.getByRole("banner");
  const toggle = header.getByRole("button", { name: /menu/ });
  const nav = header.getByRole("navigation", { name: "Navigasi halaman" });
  const calculator = nav.getByRole("link", { name: "Kalkulator" });

  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(nav).toBeHidden();
  await toggle.focus();
  await toggle.press("Enter");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(nav).toBeVisible();
  await expect(header.getByRole("link", { name: "Masuk", exact: true })).toBeVisible();
  await expect(page.locator("#landing-menu")).toHaveCSS("animation-name", "landing-menu-enter");
  const headerBox = await header.boundingBox();
  const mainBox = await page.getByRole("main").boundingBox();
  expect(mainBox!.y).toBeGreaterThanOrEqual(headerBox!.y + headerBox!.height);

  await calculator.focus();
  await calculator.press("Escape");
  await expect(toggle).toBeFocused();
  await expect(nav).toBeHidden();

  await page.emulateMedia({ reducedMotion: "reduce" });
  await toggle.click();
  await expect(page.locator("#landing-menu")).toHaveCSS("animation-name", "none");
  await calculator.click();
  await expect(page).toHaveURL(/#coba$/);
  await expect(nav).toBeHidden();
  await expect.poll(() => page.locator("#coba").evaluate((section) => section.getBoundingClientRect().top)).toBeCloseTo(0, 0);

  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(toggle).toBeHidden();
  await expect(nav).toBeVisible();

  await page.setViewportSize({ width: 390, height: 720 });
  await toggle.click();
  await header.getByRole("link", { name: "Masuk", exact: true }).click();
  await expect(page).toHaveURL(/\/masuk$/);
});

for (const { route, submit, passwordAutocomplete } of [
  { route: "/masuk", submit: "Masuk", passwordAutocomplete: "current-password" },
  { route: "/daftar", submit: "Buat akun", passwordAutocomplete: "new-password" },
]) {
  test(`${route} menyediakan autofill dan menautkan pesan validasi ke field`, async ({ page }) => {
    await page.goto(route);
    const email = page.getByLabel("Email", { exact: true });
    const password = page.getByLabel("Kata sandi", { exact: true });

    await expect(email).toHaveAttribute("autocomplete", "username");
    await expect(password).toHaveAttribute("autocomplete", passwordAutocomplete);
    if (route === "/daftar") await expect(password).toHaveAccessibleDescription("Minimal 8 karakter.");
    await expect(email).toHaveAttribute("aria-invalid", "false");
    await expect(page.getByText("Format email tidak valid.")).toHaveCount(0);

    await page.getByRole("button", { name: submit, exact: true }).click();
    await expect(email).toHaveAttribute("aria-invalid", "true");
    await expect(email).toHaveAccessibleDescription("Format email tidak valid.");
    await expect(password).toHaveAttribute("aria-invalid", "true");
    await expect(password).toHaveAccessibleDescription(
      route === "/masuk" ? "Isi kata sandi." : "Kata sandi minimal 8 karakter.",
    );

    await email.fill("pengguna@contoh.id");
    await expect(email).toHaveAttribute("aria-invalid", "false");
    await expect(page.getByText("Format email tidak valid.")).toHaveCount(0);
  });
}

test("animasi struk dapat diulang lewat keyboard dan mengikuti preferensi gerak", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const struk = page.getByRole("figure", { name: "Contoh struk makan siang" });
  await struk.scrollIntoViewIfNeeded();
  const ulang = struk.getByRole("button", { name: "Putar ulang" });
  const kertas = struk.locator(".lunch-receipt-paper");
  await expect(ulang).toBeVisible();
  await kertas.evaluate((el) => Promise.all(el.getAnimations().map((animation) => animation.finished)));

  const cetak = struk.evaluate((el) => new Promise<string>((resolve) => {
    const saatCetak = (event: Event) => {
      const nama = (event as AnimationEvent).animationName;
      if (nama === "tally-receipt-feed") {
        el.removeEventListener("animationstart", saatCetak);
        resolve(nama);
      }
    };
    el.addEventListener("animationstart", saatCetak);
  }));
  await ulang.focus();
  await ulang.press("Enter");
  expect(await cetak).toBe("tally-receipt-feed");
  await expect(ulang).toBeFocused();

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(ulang).toBeHidden();
  await expect(kertas).toHaveCSS("animation-name", "none");
  await expect(struk.getByText("Rp127.050")).toBeVisible();
});

test("tiga langkah patungan bisa dibaca dan animasinya mengikuti preferensi gerak", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const story = page.getByRole("region", { name: "Dari struk ke lunas." });
  const steps = story.getByRole("listitem").filter({ has: page.getByRole("heading", { level: 3 }) });
  await expect(steps).toHaveCount(3);
  await steps.first().scrollIntoViewIfNeeded();
  await expect(steps.first()).toHaveAttribute("data-revealed", "true");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(steps.first()).toHaveCSS("animation-name", "none");
  for (const title of ["Pengeluaran baru", "Bagian tiap orang", "2 transfer untuk lunas"]) {
    await expect(story.getByText(title, { exact: true })).toBeVisible();
  }
});
