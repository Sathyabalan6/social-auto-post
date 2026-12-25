const { open, setup } = require("../src/store");
const input = process.stdin;
if (!input.isTTY) throw Error("Use an interactive terminal");
const db = open();
if (db.prepare("select 1 from owner").get()) throw Error("Already configured");
console.log("Set operator password (12+ characters, hidden)");
input.setRawMode(true);
input.setEncoding("utf8");
let password = "",
  first;
input.on("data", (s) => {
  if (s === "\x03") process.exit(1);
  if (s === "\r" || s === "\n") {
    if (first === undefined) {
      first = password;
      password = "";
      console.log("Repeat password");
      return;
    }
    input.setRawMode(false);
    input.pause();
    if (first !== password) throw Error("Passwords differ");
    setup(db, password);
    db.close();
    console.log("Operator configured");
  } else if (s === "\x7f" || s === "\b") password = password.slice(0, -1);
  else password += s;
});
