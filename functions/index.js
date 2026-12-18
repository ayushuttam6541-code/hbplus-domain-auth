const { beforeUserCreated } = require("firebase-functions/v2/identity");
const { HttpsError } = require("firebase-functions/v2/https");

// Requires Firebase Authentication with Identity Platform / blocking functions enabled.
exports.enforceCompanyDomain = beforeUserCreated((event) => {
  const email = (event.data.email || "").trim().toLowerCase();
  if (!email.endsWith("@hbplus.fit")) {
    throw new HttpsError(
      "permission-denied",
      "Access restricted. Please login using your official domain email."
    );
  }
  if (event.data.emailVerified !== true) {
    throw new HttpsError("permission-denied", "Please use a verified company email.");
  }
});
