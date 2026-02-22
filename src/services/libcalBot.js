import fs from "fs/promises";
import path from "path";
import { chromium } from "playwright";
import { config } from "../config.js";

const authDir = path.resolve(".auth");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const dayNameToIndex = {
  Sunday: 0,
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6
};

export const getTargetBookingDate = ({ preferredDay, baseDate = new Date() } = {}) => {
  let target = new Date(baseDate);
  target.setHours(0, 0, 0, 0);
  target.setDate(target.getDate() + 14);

  if (preferredDay && preferredDay in dayNameToIndex) {
    const preferredDayIndex = dayNameToIndex[preferredDay];
    while (target.getDay() !== preferredDayIndex) {
      target.setDate(target.getDate() + 1);
    }
  }

  return target;
};

const formatDateForInput = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const toLibcalTimeLabel = (startTime) => {
  const [hoursRaw, minutes] = startTime.split(":").map(Number);
  const suffix = hoursRaw >= 12 ? "pm" : "am";
  const hours12 = hoursRaw % 12 || 12;
  return `${hours12}:${String(minutes).padStart(2, "0")}${suffix}`;
};

const getStorageStatePath = (netId) => path.join(authDir, `${netId}.json`);

const clickIfVisible = async (page, selector) => {
  const locator = page.locator(selector).first();
  if (await locator.count()) {
    if (await locator.isVisible()) {
      await locator.click();
      return true;
    }
  }
  return false;
};

const fillFirstVisible = async (page, selectors, value) => {
  for (const selector of selectors) {
    const locator = page.locator(selector).first();
    if (await locator.count()) {
      if (await locator.isVisible()) {
        await locator.fill(value);
        return true;
      }
    }
  }
  return false;
};

const goToDate = async (page, targetDate) => {
  const clicked = await clickIfVisible(page, "button:has-text('Go To Date')");
  if (!clicked) {
    throw new Error("Unable to open LibCal date picker.");
  }

  const targetEpoch = Date.UTC(
    targetDate.getFullYear(),
    targetDate.getMonth(),
    targetDate.getDate(),
    0,
    0,
    0,
    0
  );
  const targetCell = page.locator(`.datepicker-days td[data-date='${targetEpoch}']`).first();

  let found = false;
  for (let i = 0; i < 12; i += 1) {
    if (await targetCell.count()) {
      found = true;
      break;
    }
    const moved = await clickIfVisible(page, ".datepicker-days th.next");
    if (!moved) {
      break;
    }
    await page.waitForTimeout(200);
  }

  if (!found) {
    throw new Error("Unable to locate target date in LibCal date picker.");
  }

  if (await targetCell.evaluate((node) => node.classList.contains("disabled"))) {
    throw new Error(`Target date ${formatDateForInput(targetDate)} is not bookable yet.`);
  }

  await targetCell.click();
  await page.waitForTimeout(1200);
};

const isAuthPromptVisible = async (page) => {
  const promptSelectors = [
    "input[name='username']",
    "input[name='netid']",
    "#username",
    "input[type='email']",
    "input[name='password']",
    "#password",
    "input[type='password']",
    "text=Login to LibApps",
    "text=Duo"
  ];

  for (const selector of promptSelectors) {
    const locator = page.locator(selector).first();
    if ((await locator.count()) && (await locator.isVisible().catch(() => false))) {
      return true;
    }
  }

  return false;
};

const ensureAuthenticated = async (page, netId, password, options = {}) => {
  const waitForGrid = options.waitForGrid ?? true;

  const usernameFilled = await fillFirstVisible(
    page,
    ["input[name='username']", "input[name='netid']", "#username", "input[type='email']"],
    netId
  );

  const passwordFilled = await fillFirstVisible(
    page,
    ["input[name='password']", "#password", "input[type='password']"],
    password
  );

  if (usernameFilled || passwordFilled) {
    await clickIfVisible(page, "button:has-text('Sign in')");
    await clickIfVisible(page, "button:has-text('Submit')");
    await clickIfVisible(page, "input[type='submit']");
  }

  const timeoutMs = 60000;
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (waitForGrid) {
      const hasGrid = await page.locator("[data-time], .s-lc-rm-tg-cont, .timeslot, td").count();
      if (hasGrid > 0) {
        return;
      }
    } else {
      const stillPrompted = await isAuthPromptVisible(page);
      if (!stillPrompted) {
        return;
      }
    }
    await sleep(1500);
  }

  throw new Error("MFA timed out after 60 seconds.");
};

const selectTimeslot = async (page, options) => {
  const { startTime, preferredDay, podPreference } = options;
  const timeLabel = toLibcalTimeLabel(startTime);

  let locator = page
    .locator(
      `.s-lc-eq-avail[title*='${timeLabel}'][title*='${preferredDay}'] .fc-event-title-container, ` +
        `.s-lc-eq-avail[title*='${timeLabel}'][title*='${preferredDay}']`
    )
    .first();

  if (!(await locator.count())) {
    locator = page
      .locator(`.s-lc-eq-avail[title*='${timeLabel}'] .fc-event-title-container, .s-lc-eq-avail[title*='${timeLabel}']`)
      .first();
  }

  if (podPreference && podPreference !== "any available") {
    const podLocator = page
      .locator(
        `.s-lc-eq-avail[title*='${timeLabel}'][title*='${podPreference}'] .fc-event-title-container, ` +
          `.s-lc-eq-avail[title*='${timeLabel}'][title*='${podPreference}']`
      )
      .first();
    if (await podLocator.count()) {
      locator = podLocator;
    }
  }

  if (await locator.count()) {
    await locator.click();
    return;
  }

  throw new Error(`Unable to find available slot for ${preferredDay} at ${timeLabel}.`);
};

const selectDurationAndSubmit = async (page, durationMinutes, startTime) => {
  const durationSelect = page
    .locator("#bookingend_1, select[name='bookingend_1'], select[id^='bookingend_'], select[name^='bookingend_']")
    .first();

  await durationSelect.waitFor({ timeout: 8000 }).catch(() => null);
  if (!(await durationSelect.count())) {
    throw new Error("Unable to locate booking end-time dropdown (#bookingend_1 or bookingend_*)." );
  }

  const selectedValue = await durationSelect.inputValue();
  const [startHour, startMinute] = startTime.split(":").map(Number);
  const computedEnd = new Date();
  computedEnd.setHours(startHour, startMinute, 0, 0);
  computedEnd.setMinutes(computedEnd.getMinutes() + Number(durationMinutes));
  const targetTimeToken = `${String(computedEnd.getHours()).padStart(2, "0")}:${String(
    computedEnd.getMinutes()
  ).padStart(2, "0")}:00`;
  const targetLabelPrefix = toLibcalTimeLabel(
    `${String(computedEnd.getHours()).padStart(2, "0")}:${String(computedEnd.getMinutes()).padStart(2, "0")}`
  );

  const matchedOptionValue = await durationSelect.evaluate(
    (select, payload) => {
      const { targetTime, targetLabel } = payload;
      const options = Array.from(select.options);

      const exactByValue = options.find((option) => option.value.endsWith(targetTime));
      if (exactByValue) {
        return exactByValue.value;
      }

      const exactByLabel = options.find((option) =>
        option.text.toLowerCase().startsWith(targetLabel.toLowerCase())
      );
      if (exactByLabel) {
        return exactByLabel.value;
      }

      return "";
    },
    { targetTime: targetTimeToken, targetLabel: targetLabelPrefix }
  );

  if (!matchedOptionValue) {
    throw new Error(
      `Unable to match booking end time in #bookingend_1 for ${targetLabelPrefix} (+${durationMinutes}m).`
    );
  }

  if (matchedOptionValue !== selectedValue) {
    await durationSelect.selectOption(matchedOptionValue);
  }

  const clicked = await clickIfVisible(page, "button#submit_times");

  if (!clicked) {
    throw new Error("Unable to submit reservation.");
  }

  await page.waitForTimeout(1500);
};

const clickContinueToLogin = async (page) => {
  if (await isAuthPromptVisible(page)) {
    return;
  }

  const clicked =
    (await clickIfVisible(page, "button:has-text('Continue')")) ||
    (await clickIfVisible(page, "input[value*='Continue']")) ||
    (await clickIfVisible(page, "#btn-form-submit")) ||
    (await clickIfVisible(page, "button:has-text('Continue to Login')"));

  if (!clicked) {
    if (await isAuthPromptVisible(page)) {
      return;
    }

    const finalSubmitVisible = await page
      .locator("button:has-text('Submit my Booking'), input[value*='Submit my Booking']")
      .first()
      .isVisible()
      .catch(() => false);
    if (finalSubmitVisible) {
      return;
    }

    throw new Error("Unable to continue to authentication step.");
  }

  await page.waitForTimeout(1200);
};

const clickFinalSubmitBooking = async (page) => {
  const clicked =
    (await clickIfVisible(page, "button:has-text('Submit my Booking')")) ||
    (await clickIfVisible(page, "input[value*='Submit my Booking']"));

  if (!clicked) {
    throw new Error("Unable to click final 'Submit my Booking' button.");
  }

  await page.waitForTimeout(1500);
};

export const runBookingAttempt = async ({
  netId,
  password,
  preferredDay,
  startTime,
  duration,
  podPreference,
  headed,
  loginOnly = false
}) => {
  await fs.mkdir(authDir, { recursive: true });
  const storageStatePath = getStorageStatePath(netId);

  let browser;
  try {
    const hasStoredSession = await fs
      .access(storageStatePath)
      .then(() => true)
      .catch(() => false);

    browser = await chromium.launch({
      headless: headed === undefined ? !config.playwrightHeaded : !headed
    });

    const context = await browser.newContext({
      storageState: hasStoredSession ? storageStatePath : undefined
    });
    const page = await context.newPage();
    page.setDefaultTimeout(config.playwrightTimeoutMs);

    const targetDate = getTargetBookingDate({ preferredDay });

    await page.goto(config.libcalBaseUrl, {
      waitUntil: "networkidle",
      timeout: config.playwrightTimeoutMs
    });
    await page.waitForTimeout(2000);

    if (!loginOnly) {
      try {
        await goToDate(page, targetDate);
      } catch (dateError) {
        if (await isAuthPromptVisible(page)) {
          await ensureAuthenticated(page, netId, password, { waitForGrid: true });
          await goToDate(page, targetDate);
        } else {
          throw dateError;
        }
      }

      await selectTimeslot(page, { startTime, preferredDay, podPreference });
      await selectDurationAndSubmit(page, duration, startTime);

      await clickContinueToLogin(page);

      if (await isAuthPromptVisible(page)) {
        await ensureAuthenticated(page, netId, password, { waitForGrid: false });
      }

      await clickFinalSubmitBooking(page);
    } else {
      await ensureAuthenticated(page, netId, password, { waitForGrid: true });
    }

    await context.storageState({ path: storageStatePath });

    return {
      status: "success",
      message: loginOnly
        ? "Login successful and session storageState saved."
        : `Booking submitted for ${targetDate.toDateString()}.`,
      bookedForDate: targetDate
    };
  } catch (error) {
    const isMfaTimeout = String(error.message || "").includes("MFA timed out");
    return {
      status: isMfaTimeout ? "mfa_timeout" : "failed",
      message: error.message || "Unknown booking error.",
      bookedForDate: getTargetBookingDate({ preferredDay })
    };
  } finally {
    if (browser) {
      await browser.close();
    }
  }
};
