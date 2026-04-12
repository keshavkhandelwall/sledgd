import "chromedriver";
import { Builder, Browser, By, until } from "selenium-webdriver";
import chrome from "selenium-webdriver/chrome.js";
import { pathToFileURL } from "url";

export const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:5173";
export const TIMEOUT_MS = Number(process.env.E2E_TIMEOUT_MS ?? "20000");
export const HEADLESS = (process.env.E2E_HEADLESS ?? "1") !== "0";
export const STEP_PAUSE_MS = Number(process.env.E2E_STEP_PAUSE_MS ?? "0");
export const AUTH_MODAL_ROOT = "//div[contains(@style, 'z-index: 501') and .//p[contains(normalize-space(.), 'Continue as guest')]]";

export function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function sleep(ms) {
  if (!ms) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function escapeXPathText(text) {
  if (!text.includes("'")) {
    return `'${text}'`;
  }
  if (!text.includes('"')) {
    return `"${text}"`;
  }
  const parts = text.split("'").map((part) => `'${part}'`);
  return `concat(${parts.join(", \"'\", ")})`;
}

export function byTextContains(tag, text) {
  return By.xpath(`//${tag}[contains(normalize-space(.), ${escapeXPathText(text)})]`);
}

export async function waitForVisible(driver, locator, label, timeout = TIMEOUT_MS) {
  const el = await driver.wait(until.elementLocated(locator), timeout, `Timed out locating ${label}`);
  await driver.wait(until.elementIsVisible(el), timeout, `Timed out waiting for ${label} to be visible`);
  return el;
}

export async function clickElement(driver, el) {
  await driver.executeScript("arguments[0].scrollIntoView({ block: 'center' });", el);
  await driver.wait(until.elementIsEnabled(el), TIMEOUT_MS);
  await el.click();
  await sleep(STEP_PAUSE_MS);
}

export async function viewportCheck(driver, el, label) {
  const inView = await driver.executeScript(
    "const r=arguments[0].getBoundingClientRect(); return r.top < window.innerHeight && r.bottom > 0;",
    el
  );
  assert(Boolean(inView), `${label} is not in viewport`);
}

export async function runDetailedLandingFlow(driver) {
  console.log("STEP 1: Open landing page");
  await driver.get(BASE_URL);
  await driver.wait(until.titleContains("stumpd-web"), TIMEOUT_MS);

  console.log("STEP 2: Validate key landing UI elements");
  await waitForVisible(driver, byTextContains("span", "SLEDGD"), "SLEDGD brand");
  await waitForVisible(driver, byTextContains("span", "IPL 2026 Season Live"), "live status badge");
  await waitForVisible(driver, byTextContains("button", "Explore Now"), "Explore Now button");

  const navLoginButtons = await driver.findElements(byTextContains("button", "Log In"));
  const navSignUpButtons = await driver.findElements(byTextContains("button", "Sign Up"));
  assert(navLoginButtons.length >= 1, "Expected at least one Log In button");
  assert(navSignUpButtons.length >= 1, "Expected at least one Sign Up button");

  console.log("STEP 3: Open modal and verify signup validation");
  const exploreButton = await waitForVisible(driver, byTextContains("button", "Explore Now"), "Explore CTA");
  await clickElement(driver, exploreButton);

  await waitForVisible(driver, byTextContains("span", "JOIN SLEDGD"), "JOIN SLEDGD modal title");
  await waitForVisible(driver, By.xpath(`${AUTH_MODAL_ROOT}//input[@placeholder='Username']`), "username field");

  const createAccountButton = await waitForVisible(
    driver,
    By.xpath(`${AUTH_MODAL_ROOT}//button[contains(normalize-space(.), 'Create Account')]`),
    "Create Account button"
  );
  await clickElement(driver, createAccountButton);
  await waitForVisible(
    driver,
    By.xpath(`${AUTH_MODAL_ROOT}//div[contains(normalize-space(.), 'Please fill all fields')]`),
    "signup validation message"
  );

  console.log("STEP 4: Switch tabs in modal and check fields");
  const loginTabButton = await waitForVisible(
    driver,
    By.xpath(`${AUTH_MODAL_ROOT}//button[normalize-space()='Log In']`),
    "modal Log In tab"
  );
  await clickElement(driver, loginTabButton);

  await waitForVisible(
    driver,
    By.xpath(`${AUTH_MODAL_ROOT}//button[contains(normalize-space(.), 'Log In →')]`),
    "login submit button"
  );
  const usernameInputsInLogin = await driver.findElements(By.xpath(`${AUTH_MODAL_ROOT}//input[@placeholder='Username']`));
  assert(usernameInputsInLogin.length === 0, "Username field should be hidden in login mode");

  const signUpTabButton = await waitForVisible(
    driver,
    By.xpath(`${AUTH_MODAL_ROOT}//button[normalize-space()='Sign Up']`),
    "modal Sign Up tab"
  );
  await clickElement(driver, signUpTabButton);
  await waitForVisible(
    driver,
    By.xpath(`${AUTH_MODAL_ROOT}//input[@placeholder='Username']`),
    "username field after tab switch"
  );

  const closeModalButton = await waitForVisible(
    driver,
    By.xpath(`${AUTH_MODAL_ROOT}//button[normalize-space()='×']`),
    "modal close button"
  );
  await clickElement(driver, closeModalButton);

  await driver.wait(
    async () => {
      const modal = await driver.findElements(By.xpath("//p[contains(normalize-space(.), 'Continue as guest')]"));
      return modal.length === 0;
    },
    TIMEOUT_MS,
    "Modal did not close"
  );

  console.log("STEP 5: Scroll and validate lower page sections");
  const pageHeight = await driver.executeScript("return Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);");
  assert(pageHeight > 1600, `Expected a long landing page, got height=${pageHeight}`);

  await driver.executeScript("window.scrollTo({ top: 0, behavior: 'instant' });");
  await sleep(STEP_PAUSE_MS);

  const sectionMarkers = [
    { tag: "div", text: "HOW IT WORKS", label: "How It Works section" },
    { tag: "div", text: "RATE MATCHES", label: "Rate Matches feature" },
    { tag: "div", text: "RATE EVERY", label: "Rate Every Player feature" },
    { tag: "div", text: "SHARE YOUR", label: "Share Your feature" },
    { tag: "button", text: "Join Waitlist", label: "Join Waitlist button" },
    { tag: "p", text: "© 2026 Sledgd", label: "footer copyright" },
  ];

  for (const marker of sectionMarkers) {
    const markerEl = await waitForVisible(driver, byTextContains(marker.tag, marker.text), marker.label);
    await driver.executeScript("arguments[0].scrollIntoView({ block: 'center' });", markerEl);
    await viewportCheck(driver, markerEl, marker.label);
    await sleep(STEP_PAUSE_MS);
  }

  const scrolledY = await driver.executeScript("return window.scrollY;");
  assert(scrolledY > 200, "Expected page to be scrolled during section checks");
}

export async function createDriver() {
  const options = new chrome.Options();

  if (HEADLESS) {
    options.addArguments("--headless=new");
  }

  options.addArguments("--window-size=1440,900", "--disable-gpu", "--no-sandbox");

  return new Builder()
    .forBrowser(Browser.CHROME)
    .setChromeOptions(options)
    .build();
}

export async function runSmokeTest() {
  const driver = await createDriver();

  try {
    await runDetailedLandingFlow(driver);
    console.log("PASS: Detailed Selenium landing flow completed successfully.");
  } finally {
    await driver.quit();
  }
}

const isDirectExecution = process.argv[1]
  ? import.meta.url === pathToFileURL(process.argv[1]).href
  : false;

if (isDirectExecution) {
  runSmokeTest().catch((error) => {
    console.error("FAIL: Selenium smoke test failed.");
    console.error(error?.stack || error);
    process.exit(1);
  });
}
