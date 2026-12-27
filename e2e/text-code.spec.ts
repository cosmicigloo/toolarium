import { test, expect, downloadFile, waitForTool } from "./fixtures";
import { makeTestPdf, makeTestPng } from "./fixtures-data";

test.describe("Word Counter", () => {
  test("counts words, characters and reading time live, then clears and downloads", async ({ page }) => {
    await page.goto("tools/word-counter/");
    await waitForTool(page, "word-input");

    await expect(page.getByTestId("stat-words")).toHaveText("0");
    await expect(page.getByTestId("keyword-list")).toHaveCount(0);

    const sample = "Hello world. This is Toolarium!\n\nSecond paragraph here.";
    await page.getByTestId("word-input").fill(sample);
    await expect(page.getByTestId("stat-words")).toHaveText("8");
    await expect(page.getByTestId("stat-characters")).toHaveText(String(sample.length));
    await expect(page.getByTestId("stat-reading")).toHaveText("2 sec");
    await expect(page.getByTestId("keyword-list")).toBeVisible();
    await expect(page.getByTestId("keyword-list")).toContainText("toolarium");

    const downloaded = await downloadFile(page, () =>
      page.getByRole("button", { name: /\.txt$/ }).click(),
    );
    expect(downloaded.name).toBe("toolarium-text.txt");
    expect(downloaded.buffer.toString("utf8")).toBe(sample);

    await page.getByTestId("word-clear").click();
    await expect(page.getByTestId("word-input")).toHaveValue("");
    await expect(page.getByTestId("stat-words")).toHaveText("0");

    await page.getByRole("button", { name: "Load sample" }).click();
    const words = Number((await page.getByTestId("stat-words").textContent())?.replace(/,/g, ""));
    expect(words).toBeGreaterThan(50);
    await expect(page.getByTestId("stat-reading")).toHaveText("16 sec");
  });
});

test.describe("Case Converter", () => {
  test("converts between all programming and prose styles", async ({ page }) => {
    await page.goto("tools/case-converter/");
    await waitForTool(page, "case-input");

    const input = page.getByTestId("case-input");
    const output = page.getByTestId("case-output");
    await input.fill("helloWorld from HTTPServer");

    await expect(output).toHaveValue("Helloworld from Httpserver");

    await page.getByTestId("case-style-camel").click();
    await expect(output).toHaveValue("helloWorldFromHttpServer");
    await expect(page.getByTestId("case-style-camel")).toHaveAttribute("aria-pressed", "true");

    await page.getByTestId("case-style-pascal").click();
    await expect(output).toHaveValue("HelloWorldFromHttpServer");

    await page.getByTestId("case-style-snake").click();
    await expect(output).toHaveValue("hello_world_from_http_server");

    await page.getByTestId("case-style-kebab").click();
    await expect(output).toHaveValue("hello-world-from-http-server");

    await page.getByTestId("case-style-constant").click();
    await expect(output).toHaveValue("HELLO_WORLD_FROM_HTTP_SERVER");

    await page.getByTestId("case-style-upper").click();
    await expect(output).toHaveValue("HELLOWORLD FROM HTTPSERVER");

    await page.getByTestId("case-style-lower").click();
    await expect(output).toHaveValue("helloworld from httpserver");

    await input.fill("hELLO wORLD. tHIS IS A TEST!");
    await page.getByTestId("case-style-sentence").click();
    await expect(output).toHaveValue("Hello world. This is a test!");

    await input.fill("a tale of two cities");
    await page.getByTestId("case-style-title").click();
    await expect(output).toHaveValue("A Tale of Two Cities");

    await page.getByTestId("case-use-result").click();
    await expect(input).toHaveValue("A Tale of Two Cities");

    const downloaded = await downloadFile(page, () => page.getByRole("button", { name: /\.txt$/ }).click());
    expect(downloaded.name).toBe("toolarium-title.txt");
    expect(downloaded.buffer.toString("utf8")).toBe("A Tale of Two Cities");
  });
});

test.describe("JSON Formatter", () => {
  test("formats, minifies, sorts keys, validates and reports error positions", async ({ page }) => {
    await page.goto("tools/json-formatter/");
    await waitForTool(page, "json-input");

    const input = page.getByTestId("json-input");
    const output = page.getByTestId("json-output");
    const raw = '{"b":1,"a":{"d":2,"c":3},"list":[3,{"z":1,"y":2}]}';
    await input.fill(raw);

    await expect(page.getByText("Valid JSON")).toBeVisible();
    await expect(page.getByTestId("json-tree")).toBeVisible();
    await expect(output).toHaveValue("");

    await page.getByTestId("json-format-button").click();
    const pretty = await output.inputValue();
    expect(pretty).toBe(
      '{\n  "b": 1,\n  "a": {\n    "d": 2,\n    "c": 3\n  },\n  "list": [\n    3,\n    {\n      "z": 1,\n      "y": 2\n    }\n  ]\n}',
    );
    await expect(page.getByText(/Formatted with 2 spaces\./)).toBeVisible();

    // Sorting keys re-runs formatting because a run is already active.
    await page.getByLabel("Sort keys A → Z").check();
    const sorted = await output.inputValue();
    expect(sorted.indexOf('"a"')).toBeLessThan(sorted.indexOf('"b"'));
    expect(sorted.indexOf('"c"')).toBeLessThan(sorted.indexOf('"d"'));
    expect(sorted.indexOf('"y"')).toBeLessThan(sorted.indexOf('"z"'));
    await expect(page.getByText(/and sorted keys\./)).toBeVisible();

    // Indentation change re-runs too.
    await page.locator("#json-indent").selectOption("4");
    expect((await output.inputValue()).split("\n")[1]).toBe('    "a": {');
    await page.locator("#json-indent").selectOption("tab");
    expect((await output.inputValue()).split("\n")[1]).toBe('\t"a": {');

    // Minify produces compact JSON from the raw input (no sorting or extra spaces).
    await page.getByTestId("json-minify").click();
    expect(await output.inputValue()).toBe('{"b":1,"a":{"d":2,"c":3},"list":[3,{"z":1,"y":2}]}');

    const downloaded = await downloadFile(page, () =>
      page.getByRole("button", { name: "Download", exact: true }).click(),
    );
    expect(downloaded.name).toBe("toolarium-min.json");
    expect(downloaded.buffer.toString("utf8")).toBe('{"b":1,"a":{"d":2,"c":3},"list":[3,{"z":1,"y":2}]}');

    // Invalid JSON clears the output and points at the problem.
    await input.fill('{\n  "a": }');
    await expect(page.getByText("Invalid JSON").first()).toBeVisible();
    await page.getByTestId("json-format-button").click();
    await expect(output).toHaveValue("");
    await expect(page.getByText("line 2, column 8")).toBeVisible();

    // Back to valid pretty output with 2 spaces and no sorting.
    await input.fill('{"ok":true}');
    await page.locator("#json-indent").selectOption("2");
    await page.getByLabel("Sort keys A → Z").uncheck();
    await page.getByTestId("json-pretty").click();
    expect(await output.inputValue()).toBe('{\n  "ok": true\n}');
    await expect(page.getByText(/Formatted with 2 spaces\./)).toBeVisible();
  });
});

test.describe("Base64 Encoder & Decoder", () => {
  test("round-trips Unicode text, URL-safe alphabet and error states", async ({ page }) => {
    await page.goto("tools/base64-encoder-decoder/");
    await waitForTool(page, "b64-input");

    const input = page.getByTestId("b64-input");
    const output = page.getByTestId("b64-output");

    const text = "Hello, Toolarium! 🚀 Café ☕";
    await input.fill(text);
    const expected = Buffer.from(text, "utf8").toString("base64");
    await expect(output).toHaveValue(expected);

    const tricky = "???>>>___~~~ÿÿÿ";
    await input.fill(tricky);
    const standard = Buffer.from(tricky, "utf8").toString("base64");
    expect(standard).toMatch(/[+/=]/);
    await expect(output).toHaveValue(standard);

    await page.getByLabel("URL-safe alphabet").check();
    const urlSafe = await output.inputValue();
    expect(urlSafe).not.toMatch(/[+/=]/);
    expect(Buffer.from(urlSafe, "base64url").toString("utf8")).toBe(tricky);

    // Swap direction moves the output into the input and decodes it.
    await page.getByRole("button", { name: "Swap direction" }).click();
    await expect(page.getByTestId("b64-direction-decode")).toHaveAttribute("aria-pressed", "true");
    await expect(input).toHaveValue(urlSafe);
    await expect(output).toHaveValue(tricky);

    await input.fill("not base64!!");
    await expect(output).toHaveValue("");
    await expect(page.getByText(/outside the Base64 alphabet/)).toBeVisible();

    await input.fill("SGVsbG8");
    await expect(output).toHaveValue("Hello");
  });

  test("encodes files and decodes Base64 back into a binary file", async ({ page }) => {
    await page.goto("tools/base64-encoder-decoder/");
    await waitForTool(page, "b64-input");
    await page.getByTestId("b64-tab-file").click();

    const png = await makeTestPng(64, 48);
    await page.getByTestId("b64-file-input").setInputFiles({ name: "sample.png", mimeType: "image/png", buffer: png });
    await expect(page.getByTestId("b64-file-output")).toHaveValue(png.toString("base64"));
    await expect(page.getByText("sample.png").first()).toBeVisible();

    const pdf = await makeTestPdf(["Decode me"]);
    const base64 = pdf.toString("base64");
    await page.getByTestId("b64-file-decode").click();
    // Decode mode accepts plain text files that contain Base64.
    const wrapped = base64.match(/.{1,76}/g)?.join("\n") ?? base64;
    await page.getByTestId("b64-file-input").setInputFiles({
      name: "document.b64.txt",
      mimeType: "text/plain",
      buffer: Buffer.from(wrapped, "utf8"),
    });

    const result = page.getByTestId("b64-decoded-result");
    await expect(result).toBeVisible();
    await expect(result).toContainText("application/pdf");
    const downloaded = await downloadFile(page, () => page.getByTestId("b64-decoded-download").click());
    expect(downloaded.name).toBe("document.b64-decoded.pdf");
    expect(downloaded.buffer.equals(pdf)).toBe(true);

    // Invalid Base64 files show a friendly error.
    await page.getByTestId("b64-file-input").setInputFiles({
      name: "broken.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("!!!! not base64 !!!!", "utf8"),
    });
    await expect(page.getByText(/outside the Base64 alphabet/)).toBeVisible();
    await expect(result).toHaveCount(0);
  });
});

test.describe("Unit Converter", () => {
  test("converts length, temperature and data units with swap and quick picks", async ({ page }) => {
    await page.goto("tools/unit-converter/");
    await waitForTool(page, "unit-from-value");

    const value = page.getByTestId("unit-from-value");
    const result = page.getByTestId("unit-result");
    const from = page.getByTestId("unit-from-select");
    const to = page.getByTestId("unit-to-select");

    await expect(from).toHaveValue("cm");
    await expect(to).toHaveValue("in");
    await expect(result).toHaveText("3.937007874");

    await value.fill("1");
    await from.selectOption("km");
    await to.selectOption("mi");
    await expect(result).toHaveText("0.6213711922");

    await page.getByTestId("unit-swap").click();
    await expect(from).toHaveValue("mi");
    await expect(to).toHaveValue("km");
    await expect(value).toHaveValue("0.6213711922");
    // Swapping feeds the rounded result back in, so tiny rounding drift is expected.
    await expect(result).toHaveText("0.9999999999");

    // Quick conversion chip switches the units; the current value is kept.
    await page.getByRole("button", { name: "km → miles" }).click();
    await expect(from).toHaveValue("km");
    await expect(to).toHaveValue("mi");
    await value.fill("1");
    await expect(result).toHaveText("0.6213711922");

    // Temperature has offsets.
    await page.getByTestId("unit-category-temperature").click();
    await expect(page.getByTestId("unit-category-temperature")).toHaveAttribute("aria-selected", "true");
    await value.fill("100");
    await expect(result).toHaveText("212");
    await value.fill("0");
    await to.selectOption("k");
    await expect(result).toHaveText("273.15");
    await value.fill("-40");
    await from.selectOption("c");
    await to.selectOption("f");
    await expect(result).toHaveText("-40");

    // Data sizes, including the appended megajoule check through the energy category.
    await page.getByTestId("unit-category-data").click();
    await value.fill("1");
    await from.selectOption("gb");
    await to.selectOption("mb");
    await expect(result).toHaveText("1024");

    await page.getByTestId("unit-category-energy").click();
    await value.fill("1");
    await from.selectOption("kwh");
    await to.selectOption("mj");
    await expect(result).toHaveText("3.6");

    await value.fill("");
    await expect(result).toHaveText("—");
    await page.getByTestId("unit-table").waitFor({ state: "detached" });
  });
});

test.describe("Password Generator", () => {
  test("generates strong passwords, respects options and updates strength", async ({ page }) => {
    await page.goto("tools/password-generator/");
    await waitForTool(page, "password-output");

    const output = page.getByTestId("password-output");
    const first = await output.textContent();
    expect(first).toHaveLength(20);
    expect(first).toMatch(/[a-z]/);
    expect(first).toMatch(/[A-Z]/);
    expect(first).toMatch(/[0-9]/);
    expect(first).toMatch(/[^A-Za-z0-9]/);
    await expect(page.getByTestId("password-strength")).toContainText("Excellent");
    await expect(page.getByTestId("password-strength")).toContainText("129 bits of entropy");

    await page.getByTestId("password-regenerate").click();
    const second = (await output.textContent()) as string;
    expect(second).not.toBe(first);
    expect(second).toHaveLength(20);
    await expect(page.getByTestId("password-history")).toContainText(second);

    // Length chips regenerate immediately.
    await page.getByRole("button", { name: "32", exact: true }).click();
    await expect(output).toHaveText(/^.{32}$/);

    // Leave only lowercase selected -> checkbox becomes the protected last option.
    await page.getByTestId("password-uppercase").uncheck();
    await page.getByTestId("password-numbers").uncheck();
    await page.getByTestId("password-symbols").uncheck();
    await expect(output).toHaveText(/^[a-z]{32}$/);
    await expect(page.getByTestId("password-lowercase")).toBeDisabled();

    await page.getByRole("button", { name: "12", exact: true }).click();
    await expect(output).toHaveText(/^[a-z]{12}$/);
    await expect(page.getByTestId("password-strength")).toContainText("Fair");

    // Re-enable everything, exclude ambiguous characters and check a long password.
    await page.getByTestId("password-uppercase").check();
    await page.getByTestId("password-numbers").check();
    await page.getByTestId("password-symbols").check();
    await page.getByLabel("Exclude ambiguous characters").check();
    // The length slider goes up to 64 even though the quick chips stop at 48.
    await page.getByTestId("password-length").fill("64");
    const long = (await output.textContent()) as string;
    expect(long).toHaveLength(64);
    expect(long).not.toMatch(/[Il1O0o]/);
    expect(long).toMatch(/[a-z]/);
    expect(long).toMatch(/[A-Z]/);
    expect(long).toMatch(/[0-9]/);
    expect(long).toMatch(/[^A-Za-z0-9]/);
  });

  test("passphrase mode joins dictionary words with the chosen options", async ({ page }) => {
    await page.goto("tools/password-generator/");
    await waitForTool(page, "password-output");
    await page.getByTestId("password-mode-passphrase").click();

    const output = page.getByTestId("passphrase-output");
    const initial = (await output.textContent()) as string;
    const words = initial.split("-");
    expect(words).toHaveLength(5);
    for (const word of words) expect(word).toMatch(/^[A-Z][a-z]+(\d{2})?$/);
    expect(words.filter((word) => /\d{2}$/.test(word))).toHaveLength(1);
    // Five dictionary words plus a two-digit number lands around 46 bits.
    await expect(page.getByTestId("password-strength")).toContainText("Fair");
    await expect(page.getByTestId("password-strength")).toContainText("46 bits of entropy");

    // Turn off capitals and numbers, switch to spaces: plain lowercase words.
    await page.getByLabel("Capitalize each word").uncheck();
    await page.getByLabel("Add a random two-digit number").uncheck();
    await page.getByRole("button", { name: "Space", exact: true }).click();
    const plain = ((await output.textContent()) as string).split(" ");
    expect(plain).toHaveLength(5);
    for (const word of plain) expect(word).toMatch(/^[a-z]+$/);

    // Turn the options back on and check the formatting again.
    await page.getByLabel("Capitalize each word").check();
    await page.getByLabel("Add a random two-digit number").check();
    const value = (await output.textContent()) as string;
    const parts = value.split(" ");
    expect(parts).toHaveLength(5);
    for (const part of parts) expect(part).toMatch(/^[A-Z][a-z]+(\d{2})?$/);
    expect(parts.filter((part) => /\d{2}$/.test(part))).toHaveLength(1);

    // Changing the word count via the range input regenerates the passphrase.
    await page.locator("#passphrase-words").fill("8");
    const eight = ((await output.textContent()) as string).split(" ");
    expect(eight).toHaveLength(8);
    await expect(page.getByTestId("password-strength")).toContainText("Good");
    await expect(page.getByTestId("password-strength")).toContainText("bits of entropy");
  });
});
