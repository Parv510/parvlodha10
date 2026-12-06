/* Firebase project used for Google sign-in and saving clients online (the same project as parvlodha.com's games).
   These values are public by design: what keeps clients private is the sign-in and the Firestore rules,
   which let each Google account read and write only its own clients (see firestore.rules).
   Set to null to turn online saving off; the site then saves on this computer only. */
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyBCcNLrBosNTS06lF3YkVTl_w0APZDfXpk",
  authDomain: "parv-studying.firebaseapp.com",
  projectId: "parv-studying",
  storageBucket: "parv-studying.firebasestorage.app",
  messagingSenderId: "844333245669",
  appId: "1:844333245669:web:dd3072955aa8d2aa32e00c"
};
