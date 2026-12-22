// A valid, made-up delivery address for checkout tests.
export async function fillCheckout(page) {
  await page.getByLabel('Full name *').fill('Test Shopper');
  await page.getByLabel('Email address *').fill('shopper@example.com');
  await page.getByLabel('House, building, street and landmark *').fill('Flat 1, Test Apartments, Test Road');
  await page.getByLabel('PIN code *').fill('400001');
  await page.getByLabel('City *').fill('Mumbai');
  await page.getByLabel('State *').selectOption('Maharashtra');
  await page.getByLabel('Phone number *').fill('9000000000');
  await page.getByLabel(/I am 18 or older/).check();
}
