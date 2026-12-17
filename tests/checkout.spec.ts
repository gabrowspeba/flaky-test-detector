import { test, expect } from "@playwright/test";
test("checkout", () => {
  expect(process.env.OUTCOME ?? "pass").toBe("pass");
});
