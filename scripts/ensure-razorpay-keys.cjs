const fs = require("node:fs");
const path = require("node:path");

function clean(value) {
  let next = String(value || "").trim();
  if ((next.startsWith('"') && next.endsWith('"')) || (next.startsWith("'") && next.endsWith("'"))) {
    next = next.slice(1, -1).trim();
  }
  return next;
}

function pick(names) {
  for (const name of names) {
    const value = clean(process.env[name]);
    if (value) return value;
  }
  return "";
}

const keyId = pick(["RAZORPAY_KEY_ID", "RAZOR_KEY_ID"]);
const keySecret = pick(["RAZORPAY_KEY_SECRET", "RAZOR_KEY_SECRET"]);
const target = path.join(__dirname, "..", "src", "generated", "razorpay-keys.ts");
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.writeFileSync(
  target,
  `/** Replaced during the Amplify build. The committed value stays empty. */\nexport const builtRazorpayKeyId = ${JSON.stringify(keyId)};\nexport const builtRazorpayKeySecret = ${JSON.stringify(keySecret)};\n`,
);

let keyStatus = "missing";
if (keyId.startsWith("rzp_test_")) keyStatus = "test key";
else if (keyId.startsWith("rzp_live_")) keyStatus = "live key";
else if (keyId.startsWith("acc_")) keyStatus = "account id";
else if (keyId) keyStatus = "not a key id";
console.log(`Razorpay build key id: ${keyStatus}. Secret: ${keySecret.length >= 8 ? "present" : "missing"}.`);
