// Usage: npm run set-role -- user@example.com admin
// Sets the trusted `role` custom claim. The user must sign in again for it to take effect.
import { cert, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

const [email, role = "admin"] = process.argv.slice(2);
if (!email || !["admin", "supplier", "customer"].includes(role)) {
  console.error("Usage: npm run set-role -- <email> <admin|supplier|customer>");
  process.exit(1);
}

const { FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY } = process.env;
if (!FIREBASE_PROJECT_ID || !FIREBASE_CLIENT_EMAIL || !FIREBASE_PRIVATE_KEY) {
  console.error("Missing FIREBASE_PROJECT_ID / FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY (see .env.local).");
  process.exit(1);
}

initializeApp({
  credential: cert({ projectId: FIREBASE_PROJECT_ID, clientEmail: FIREBASE_CLIENT_EMAIL, privateKey: FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n") }),
});

const auth = getAuth();
const user = await auth.getUserByEmail(email);
await auth.setCustomUserClaims(user.uid, { role });
await auth.revokeRefreshTokens(user.uid);
await getFirestore().collection("users").doc(user.uid).set({ role }, { merge: true });
console.log(`Set role "${role}" for ${email} (${user.uid}). They must sign in again.`);
