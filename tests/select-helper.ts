import type { Locator } from "@playwright/test";
export async function selectValue(trigger: Locator, value: string) {
  const index = await trigger
    .locator("..")
    .locator("select")
    .evaluate(
      (el: HTMLSelectElement, value) =>
        Array.from(el.options).findIndex((o) => o.value === value),
      value,
    );
  if (index < 0) throw Error(`Missing option ${value}`);
  await trigger.click();
  await trigger
    .page()
    .getByRole("listbox")
    .getByRole("option")
    .nth(index)
    .click();
}
