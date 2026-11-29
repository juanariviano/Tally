import { expect, test, type Page } from "@playwright/test";

/** Akun uji dari packages/server/scripts/seed.ts (khusus emulator). */
const SEED_EMAIL = "juan@contoh.id";
const SEED_PASSWORD = "tally123";

async function masuk(page: Page, email = SEED_EMAIL) {
  await page.goto("/masuk");
  await page.fill("#email", email);
  await page.fill("#password", SEED_PASSWORD);
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
  await page.waitForURL("**/groups");
}

test("bagian Belum lunas mengikuti akun anggota dan admin", async ({ page }) => {
  await masuk(page, "budi@contoh.id");
  await bukaGrupBali(page);
  const unpaidCard = page.getByRole("link", { name: /^Belum lunas/ });
  await expect(unpaidCard).toContainText("1 transfer");
  await unpaidCard.click();

  const unpaid = page.locator("section").filter({ has: page.getByRole("heading", { name: /^Belum lunas/ }) });
  await expect(unpaid.getByRole("listitem")).toHaveCount(1);
  await expect(unpaid.getByText("Kamu ke Juan")).toBeVisible();

  await page.goto("/akun");
  await page.getByRole("button", { name: "Keluar", exact: true }).click();
  await expect(page).toHaveURL((url) => url.pathname === "/" || url.pathname === "/masuk");
  await masuk(page);
  await bukaGrupBali(page);
  await unpaidCard.click();
  await expect(unpaid.getByText("Budi ke Kamu")).toBeVisible();
  await expect(unpaid.getByText("Dewi ke Kamu")).toBeVisible();
});

async function bukaGrupBali(page: Page) {
  await page.getByRole("link", { name: /Liburan Bali 2026/ }).click();
  await page.waitForURL(/\/groups\/[^/]+$/);
  await expect(page.getByText(/Kamu (akan menerima|perlu membayar|sudah impas)/)).toBeVisible();
}

test("form profil grup bisa digulir sampai tombol Simpan di desktop yang pendek", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 650 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await masuk(page);
  await bukaGrupBali(page);
  await page.goto(`${page.url()}/anggota`);
  await page.getByRole("button", { name: "Aksi untuk Juan" }).click();
  await page.getByRole("menuitem", { name: "Ubah profil grup" }).click();

  const dialog = page.getByRole("dialog", { name: "Ubah Juan" });
  const title = dialog.getByRole("heading", { name: "Ubah Juan" });
  const save = dialog.getByRole("button", { name: "Simpan", exact: true });
  await expect(title).toBeInViewport({ ratio: 1 });
  await expect(save).not.toBeInViewport();

  await dialog.getByRole("textbox", { name: "Nama di grup" }).hover();
  await page.mouse.wheel(0, 1000);
  await expect(save).toBeInViewport({ ratio: 1 });
  await expect(title).toBeInViewport({ ratio: 1 });
  await save.click({ trial: true });
});

test("lima pintasan grup muat di bilah bawah pada lebar 320 px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await masuk(page);
  await bukaGrupBali(page);

  const dock = page.getByRole("navigation", { name: "Bagian grup" });
  const links = dock.getByRole("link");
  await expect(links).toHaveCount(5);
  await page.evaluate(() => document.fonts.ready);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  const boxes = await Promise.all((await links.all()).map((link) => link.boundingBox()));
  expect(boxes.every((box) => box && box.width >= 44 && box.height >= 44 && box.y === boxes[0]?.y)).toBe(true);

  const anggota = dock.getByRole("link", { name: "Anggota", exact: true });
  await anggota.tap();
  await expect(page).toHaveURL(/\/anggota$/);
  await expect(anggota).toHaveAttribute("aria-current", "page");
});

test("Enter saat komposisi IME tidak menambahkan nama teman", async ({ page }) => {
  await masuk(page);
  await page.getByRole("button", { name: "Buat grup" }).first().click();
  const dialog = page.getByRole("dialog");
  const nama = dialog.getByRole("textbox", { name: "Nama teman (opsional)" });
  await nama.fill("山田");

  await nama.dispatchEvent("keydown", { key: "Enter", isComposing: true });
  await expect(nama).toHaveValue("山田");

  await nama.evaluate((input) => {
    const event = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
    Object.defineProperty(event, "keyCode", { value: 229 });
    input.dispatchEvent(event);
  });
  await expect(nama).toHaveValue("山田");
  await expect(dialog.getByRole("button", { name: "Hapus 山田" })).toHaveCount(0);

  await nama.press("Enter");
  await expect(nama).toHaveValue("");
  await expect(dialog.getByRole("button", { name: "Hapus 山田" })).toBeVisible();
});

test("mencatat pengeluaran dengan satu kalimat lalu muncul di ringkasan", async ({ page }) => {
  await masuk(page);
  await bukaGrupBali(page);

  await page.getByRole("link", { name: "Catat pengeluaran" }).first().click();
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
  await page.getByRole("button", { name: "Menu grup" }).tap();
  await page.getByRole("menuitem", { name: "Anggota & undangan" }).tap();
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

test("admin mendapat pemberitahuan untuk grup aktif dan bisa menghapus grup setelah ditutup", async ({ page }) => {
  await masuk(page);
  const name = `Uji hapus ${Date.now()}`;
  await page.getByRole("button", { name: "Buat grup" }).first().click();
  const sheet = page.getByRole("dialog");
  await sheet.locator("#group-name").fill(name);
  await sheet.locator("#display-name").fill("Juan");
  await sheet.getByRole("button", { name: "Buat grup" }).click();
  await page.waitForURL(/\/groups\/[^/]+$/);
  const settings = `${page.url()}/pengaturan`;

  await page.goto(settings);
  const deleteButton = page.getByRole("button", { name: "Hapus grup", exact: true });
  await deleteButton.click();
  await expect(page.getByRole("alert").filter({ hasText: "Grup hanya bisa dihapus setelah ditutup." })).toBeVisible();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);

  await page.getByRole("button", { name: "Tutup grup", exact: true }).click();
  const dialog = page.getByRole("alertdialog");
  await dialog.getByRole("button", { name: "Tutup grup", exact: true }).click();
  await expect(page.getByText("Grup ini sudah ditutup.", { exact: true })).toBeVisible();

  await deleteButton.click();
  await expect(dialog).toHaveAccessibleName(`Hapus “${name}”?`);
  await expect(dialog.getByRole("button", { name: "Batal" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(deleteButton).toBeFocused();
  await deleteButton.click();

  const deleted = page.waitForResponse((response) =>
    response.url().endsWith("/api/deleteGroup") && response.request().method() === "POST",
  );
  await dialog.getByRole("button", { name: "Hapus permanen" }).click();
  expect((await deleted).ok()).toBe(true);
  await page.waitForURL("**/groups");
  await expect(page.getByText(name, { exact: true })).toHaveCount(0);

  await page.goto(settings);
  await expect(page.getByText("Grup tidak ditemukan", { exact: true })).toBeVisible();
});

test("struk bisa dipilih dari kamera atau galeri dan nama item panjang tetap terbaca", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await masuk(page);
  await bukaGrupBali(page);
  await page.getByRole("link", { name: "Catat pengeluaran" }).first().click();

  const sharing = page.getByRole("radiogroup", { name: "Cara membagi" });
  const options = sharing.getByRole("radio");
  await expect(options).toHaveCount(5);
  expect(await options.evaluateAll((buttons) => buttons.every((button) => {
    const label = button.querySelector("span")!;
    const box = button.getBoundingClientRect();
    return box.height >= 44 && box.width >= 44 && label.scrollWidth <= label.clientWidth + 1;
  }))).toBe(true);
  const exact = sharing.getByRole("radio", { name: "Nominal" });
  await exact.click();
  await expect(exact).toHaveAttribute("aria-checked", "true");
  await exact.click();
  await expect(exact).toHaveAttribute("aria-checked", "true");

  const merchant = `Uji struk ${Date.now()}`;
  const itemName = "Nasi bakar ayam kemangi dengan sambal matah, lalapan, dan kerupuk ekstra renyah";
  await page.route("**/api/scanReceipt", (route) => route.fulfill({
    json: {
      result: {
        receipt: {
          merchant, date: null, items: [{ name: itemName, quantity: 2, total: 22_000 }],
          subtotal: 22_000, tax: 2_420, service: 2_200, discount: 0, otherCharges: 0, total: 26_620,
        },
        needsReview: false, issues: [], remainingToday: 19,
      },
    },
  }));

  for (const { label, capture } of [{ label: "Ambil foto", capture: "environment" }, { label: "Unggah foto", capture: null }]) {
    const opening = page.waitForEvent("filechooser");
    const action = page.getByRole("button", { name: label, exact: true });
    await action.click();
    const picker = await opening;
    expect(await picker.element().getAttribute("capture")).toBe(capture);

    const scanned = page.waitForResponse((response) => response.url().endsWith("/api/scanReceipt"));
    await picker.setFiles({
      name: "struk.png",
      mimeType: "image/png",
      buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l1sAAAAASUVORK5CYII=", "base64"),
    });
    expect((await scanned).ok()).toBe(true);
    await expect(action).toBeEnabled();
  }

  await expect(sharing.getByRole("radio", { name: "Struk", exact: true })).toHaveAttribute("aria-checked", "true");
  const summary = page.getByRole("article", { name: "Hasil scan struk" });
  await expect(summary.getByRole("heading", { name: "Struk terbaca" })).toBeVisible();
  await expect(summary.getByText("Pajak", { exact: true })).toBeVisible();
  await expect(summary.getByText("Rp26.620", { exact: true })).toBeVisible();

  const name = page.getByRole("textbox", { name: "Nama item 1" });
  await expect(name).toHaveValue(itemName);
  expect(await name.evaluate((element) => element.scrollHeight - element.clientHeight)).toBeLessThanOrEqual(1);
  const nameBox = (await name.boundingBox())!;
  const priceBox = (await page.getByRole("textbox", { name: "Harga item 1" }).boundingBox())!;
  expect(priceBox.y).toBeGreaterThanOrEqual(nameBox.y + nameBox.height);

  const saved = page.waitForResponse((response) => response.url().endsWith("/api/addTransaction"));
  await page.getByRole("button", { name: /Simpan/ }).click();
  expect((await saved).ok()).toBe(true);
  await page.getByRole("link", { name: new RegExp(merchant) }).click();
  const savedItem = page.getByText(itemName, { exact: true });
  await expect(savedItem).toBeVisible();
  await expect(savedItem).toHaveCSS("overflow-wrap", "anywhere");
});

test("nama panjang tetap terlihat utuh saat membagi berdasarkan nominal di ponsel", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await masuk(page);

  const friend = "Muhammad Adityawarman Putra Kusuma";
  await page.getByRole("button", { name: "Buat grup" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.locator("#group-name").fill(`Uji nominal ${Date.now()}`);
  await dialog.locator("#display-name").fill("Juan");
  await dialog.getByRole("textbox", { name: "Nama teman (opsional)" }).fill(friend);
  await dialog.getByRole("button", { name: "Tambah nama teman" }).click();
  await dialog.getByRole("button", { name: "Buat grup" }).click();
  await page.waitForURL(/\/groups\/[^/]+$/);
  await page.goto(`${page.url()}/transaksi/baru`);

  await page.locator("#tx-total").fill("250000");
  await page.getByRole("radio", { name: "Nominal", exact: true }).click();
  const amount = page.getByRole("textbox", { name: `Bagian ${friend}`, exact: true });
  await amount.fill("250000");
  await expect(amount).toHaveValue("250.000");
  const name = page.locator("label").getByText(friend, { exact: true });
  await expect(name).toBeVisible();
  expect(await name.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(1);
  const nameBox = (await name.boundingBox())!;
  const amountBox = (await amount.boundingBox())!;
  expect(amountBox.y).toBeGreaterThanOrEqual(nameBox.y + nameBox.height);
  const amountField = (await amount.locator("..").boundingBox())!;
  const memberRow = (await name.locator("xpath=../..").boundingBox())!;
  expect(amountField.x + amountField.width).toBeLessThanOrEqual(memberRow.x + memberRow.width);

  const preview = page.getByRole("heading", { name: "Bagian tiap orang" }).locator("xpath=ancestor::section[1]");
  await expect(preview.getByText(friend, { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /Simpan/ })).toBeEnabled();
});
