import { expect, test, type Page } from "@playwright/test";

/** Akun uji dari packages/server/scripts/seed.ts (khusus emulator). */
const SEED_EMAIL = "juan@contoh.id";
const SEED_PASSWORD = "tally123";

async function masuk(page: Page) {
  await page.goto("/masuk");
  await page.fill("#email", SEED_EMAIL);
  await page.fill("#password", SEED_PASSWORD);
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
  await page.waitForURL("**/groups");
}

async function bukaGrupBali(page: Page) {
  await page.getByRole("link", { name: /Liburan Bali 2026/ }).click();
  await page.waitForURL(/\/groups\/[^/]+$/);
  await expect(page.getByText(/Kamu (akan menerima|perlu membayar|sudah impas)/)).toBeVisible();
}

test("mencatat pengeluaran dengan satu kalimat lalu muncul di ringkasan", async ({ page }) => {
  await masuk(page);
  await bukaGrupBali(page);

  await page.getByRole("link", { name: "Tambah pengeluaran" }).first().click();
  await page.waitForURL(/\/transaksi\/baru$/);

  // "Ketik satu kalimat": nominal terisi otomatis dari judul.
  const judul = `Es kelapa ${Date.now() % 10000}`;
  await page.fill("#tx-title", `${judul} 60rb`);
  await page.locator("#tx-title").blur();
  await expect(page.locator("#tx-total")).toHaveValue("60.000");
  await expect(page.locator("#tx-title")).toHaveValue(judul);

  // Bagi rata ke 4 anggota → pratinjau dari @tally/core: Rp15.000 per orang.
  await expect(page.getByRole("button", { name: /Simpan/ })).toContainText("Rp60.000");
  await expect(page.getByText("Rp15.000").first()).toBeVisible();

  // Wajib benar-benar terkirim ke server: halaman grup juga menampilkan transaksi yang masih
  // di antrean, jadi "judul terlihat" saja tidak membuktikan apa-apa.
  if (process.env.E2E_DEBUG) page.on("console", (m) => m.text().includes("[Tally]") && console.log("[console]", m.text()));
  const saved = page.waitForResponse((r) => r.url().endsWith("/api/addTransaction") && r.request().method() === "POST");
  await page.getByRole("button", { name: /Simpan/ }).click();
  expect((await saved).status()).toBe(200);
  await page.waitForURL(/\/groups\/[^/]+$/);
  await expect(page.getByText(judul)).toBeVisible();
  await expect(page.getByText(/Menunggu sinyal|Mengirim ulang/)).toHaveCount(0);
});

test("tamu bergabung lewat tautan undangan hanya dengan mengisi nama", async ({ page, browser }) => {
  await masuk(page);
  await bukaGrupBali(page);
  await page.getByRole("link", { name: "Anggota" }).first().click();
  await page.waitForURL(/\/anggota$/);
  await page.getByRole("button", { name: "Undang" }).click();
  const tautan = (await page.locator("p", { hasText: "/join/" }).first().textContent())?.trim();
  expect(tautan).toMatch(/\/join\/[A-Za-z0-9_-]{43}$/);

  // Konteks baru = peramban lain tanpa login.
  const tamuContext = await browser.newContext();
  const tamu = await tamuContext.newPage();
  await tamu.goto(tautan!);
  await expect(tamu.getByRole("heading", { name: "Liburan Bali 2026" })).toBeVisible();
  const nama = `Tamu ${Date.now() % 10000}`;
  await tamu.fill("#join-name", nama);
  await tamu.getByRole("button", { name: "Gabung tanpa daftar" }).click();
  await tamu.waitForURL(/\/groups\/[^/]+$/);
  await expect(tamu.getByText(/Kamu sudah impas|Kamu akan menerima|Kamu perlu membayar/)).toBeVisible();
  await tamuContext.close();
});

/** Screenshot dialog setelah animasi masuk selesai (hanya bila E2E_SCREENSHOT_DIR diisi). */
async function screenshotDialog(page: Page, name: string) {
  const dir = process.env.E2E_SCREENSHOT_DIR;
  if (!dir) return;
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity) // abaikan spinner/pulse
        .map((a) => a.finished),
    ),
  );
  await page.screenshot({ path: `${dir}/${name}.png` });
}

test("menutup grup memperingatkan bahwa semua foto bukti bayar akan dihapus", async ({ page, browser }) => {
  await masuk(page);
  await page.getByRole("button", { name: "Buat grup" }).first().click();
  const sheet = page.getByRole("dialog");
  await sheet.locator("#group-name").fill(`Uji tutup ${Date.now()}`);
  await sheet.locator("#display-name").fill("Juan");
  await sheet.getByRole("button", { name: "Buat grup" }).click();
  await page.waitForURL(/\/groups\/[^/]+$/);
  const pengaturan = `${page.url()}/pengaturan`;

  await page.goto(pengaturan);
  await expect(page.getByText(/semua foto bukti bayar dihapus permanen/)).toBeVisible();
  await page.getByRole("button", { name: "Tutup grup" }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog.getByText("Semua foto bukti bayar akan dihapus permanen")).toBeVisible();
  await screenshotDialog(page, "tutup-grup-ponsel");

  if (process.env.E2E_SCREENSHOT_DIR) {
    // Lebar desktop di konteks terpisah (bukan emulasi ponsel yang dilebarkan).
    const desktop = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 1280, height: 800 } });
    const dp = await desktop.newPage();
    await masuk(dp);
    await dp.goto(pengaturan);
    await dp.getByRole("button", { name: "Tutup grup" }).click();
    await expect(dp.getByRole("alertdialog").getByText("Semua foto bukti bayar akan dihapus permanen")).toBeVisible();
    await screenshotDialog(dp, "tutup-grup-desktop");
    await desktop.close();
  }

  await dialog.getByRole("button", { name: "Tutup grup" }).click();
  await expect(page.getByText(/Grup ditutup dan foto bukti bayar dihapus/)).toBeVisible();
});

test("penerima mengonfirmasi transfer yang sudah diklaim lunas (aturan produk 2)", async ({ page }) => {
  await masuk(page);
  await bukaGrupBali(page);
  await page.goto(`${page.url()}/settle`);

  // Data contoh: Citra menekan "Lunasi" untuk transfernya ke Juan → menunggu konfirmasi Juan.
  await expect(page.getByText(/Citra bilang sudah transfer/)).toBeVisible();
  await screenshotDialog(page, "konfirmasi-ponsel");
  const confirmed = page.waitForResponse((r) => r.url().endsWith("/api/confirmSettlement") && r.request().method() === "POST");
  await page.getByRole("button", { name: "Konfirmasi" }).first().click();
  expect((await confirmed).status()).toBe(200);
  await expect(page.getByText(/dikonfirmasi kamu/)).toBeVisible();
  await expect(page.getByText(/Citra bilang sudah transfer/)).toHaveCount(0);
});
