import { expect, test } from "@playwright/test";

test("contoh struk sesuai kalkulator dan bagian berubah saat pesanan diubah", async ({ page }) => {
  await page.goto("/");
  const total = page.locator("#coba dl").getByText("Total", { exact: true }).locator("+ dd");
  const contoh = page.getByRole("figure", { name: "Contoh struk makan siang" });
  await expect(contoh.getByText("Rp127.050", { exact: true })).toBeVisible();
  await expect(contoh.getByText("Juan", { exact: true }).locator("+ dd")).toHaveText("Rp48.510");
  await page.getByRole("link", { name: "Coba hitung struk" }).click();
  await expect(total).toHaveText("Rp127.050");

  await page.getByRole("textbox", { name: "Harga pesanan Juan" }).fill("48000");
  await expect(total).toHaveText("Rp138.600");
  await page.getByRole("checkbox", { name: "PB1 10%" }).uncheck();
  await expect(total).toHaveText("Rp126.000");

  await page.getByRole("radio", { name: "Juan" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Budi" })).toBeChecked();
  await expect(page.getByText("Juan → Budi")).toContainText("Rp54.600");
});
