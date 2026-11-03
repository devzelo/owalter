/* Prints the current authenticator code for the development admin, so you can
   sign in to the admin portal locally without a phone. Development secret only. */
import { DEV_ADMIN } from "../admin/dev-seed.js";
import { totp } from "../auth/totp.js";

const remaining = 30 - (Math.floor(Date.now() / 1000) % 30);
console.log(`${totp(DEV_ADMIN.totpSecret)}  (valid ~${remaining}s more; ${DEV_ADMIN.email})`);
