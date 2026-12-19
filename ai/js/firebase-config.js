/* Firebase project used for Google sign-in (the same project as the rest of parvlodha.com).
   These values are public by design: they only say which project to sign in to.
   The Parv AI server checks every request's sign-in itself. */
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyBCcNLrBosNTS06lF3YkVTl_w0APZDfXpk",
  // On parvlodha.com the Google sign-in step runs on the site itself (the files in /__/auth/ there), so the
  // sign-in survives browsers that block cross-site storage. Anywhere else it runs on Firebase's own address.
  authDomain: /^(www\.)?parvlodha\.com$/.test(location.hostname) ? location.hostname : "parv-studying.firebaseapp.com",
  projectId: "parv-studying",
  storageBucket: "parv-studying.firebasestorage.app",
  messagingSenderId: "844333245669",
  appId: "1:844333245669:web:dd3072955aa8d2aa32e00c"
};
