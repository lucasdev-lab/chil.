/* Chil settings. Chil is free: REQUIRE_ACTIVATION is false. Set it to true to bring paid plans back. */
window.CHIL_CONFIG = {
  REQUIRE_ACTIVATION: false,
  VERSION: '2.1.22',   // the newest version you have published. Buyers are told when this is higher than the version they run.
  SITE_URL: 'https://lucasdev-lab.github.io/chil/',   // where the web app lives (the Android app checks here for new versions)
  FIREBASE: { apiKey: 'AIzaSyAPbELK4SX5xg6YooNfhqUqQFMg6dLyIKs', projectId: 'chil-71e2a' },   // fill from your Firebase project (see the guide). Empty = cloud is switched off.
  APK_VERSION: '1.0.16',   // the newest Android app (APK) version. Raise it only when the Android part changes.
  APK_URL: '',           // optional: a download link for the newest Chil.apk (Google Drive, etc.). Shown to Android users when a new version is ready.
  // Shown on the activation and renewal screens. Fill these in before you start selling.
  SELLER_NAME: '',
  SELLER_WHATSAPP: '254728983936',   // e.g. 254712345678 (no plus, no spaces)
  PAY_INSTRUCTIONS: '',  // e.g. Pay to M-Pesa Till 123456. 1 month Ksh 500, 3 months Ksh 1,350, 6 months Ksh 2,400, 12 months Ksh 4,200.
  WARN_DAYS: 7,          // show the "subscription ends soon" banner this many days before the end
  GRACE_DAYS: 1,         // extra days after the end date before the app locks
  // Copies you want to switch off. Paste Device IDs from your code maker (it writes this list for you), then upload this file again.
  BLOCKED: [],
  PUBLIC_KEY_JWK: {"kty":"EC","crv":"P-256","x":"F0dhj_ciVUMtPG-4qB7nKpZ1CHa_nZn15JlJHCSv-6w","y":"GfIBI4qD7Du8RhpDiDrF105f2g0j0jE--rnRUE0rQMM"}
};
