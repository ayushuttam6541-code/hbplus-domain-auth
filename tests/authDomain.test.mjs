import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import ts from "typescript";

function loadAuthModule() {
  const authPath = path.resolve("src/config/auth.ts");
  const source = fs.readFileSync(authPath, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  });

  const mod = { exports: {} };
  const fn = new Function("exports", "module", outputText);
  fn(mod.exports, mod);
  return mod.exports;
}

const { ALLOWED_DOMAIN, ACCESS_RESTRICTED_ERROR, getEmailDomain, isAllowedEmail } =
  loadAuthModule();

test("allows exact @hbplus.fit emails regardless of casing or whitespace", () => {
  assert.equal(ALLOWED_DOMAIN, "hbplus.fit");
  assert.equal(isAllowedEmail("example@hbplus.fit"), true);
  assert.equal(isAllowedEmail("  User.Name@HBPLUS.FIT "), true);
  assert.equal(getEmailDomain("alex+work@hbplus.fit"), "hbplus.fit");
});

test("rejects personal, subdomain, lookalike, and malformed emails", () => {
  assert.equal(isAllowedEmail("example@gmail.com"), false);
  assert.equal(isAllowedEmail("user@sub.hbplus.fit"), false);
  assert.equal(isAllowedEmail("user@hbplus.fit.evil.com"), false);
  assert.equal(isAllowedEmail("hbplus.fit"), false);
  assert.equal(isAllowedEmail("@hbplus.fit"), false);
  assert.equal(isAllowedEmail(""), false);
  assert.equal(isAllowedEmail(null), false);
  assert.equal(isAllowedEmail(undefined), false);
});

test("exports the exact required restriction error message", () => {
  assert.equal(
    ACCESS_RESTRICTED_ERROR,
    "Access restricted. Please login using your official domain email."
  );
});
