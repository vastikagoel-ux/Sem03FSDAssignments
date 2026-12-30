const EventEmitter = require("events");
const myEmitter = new EventEmitter();

//login
myEmitter.on("login", (username) => {
  console.log(`User ${username} logged in successfully!`);
});
myEmitter.emit("login", "Vastika");

//submit
myEmitter.on("submit", () => {
  console.log(`assignment submitted`);
});
myEmitter.emit("submit");

//logout
myEmitter.on("logout", (studentName) => {
  console.log(`Student ${studentName} logged out.`);
});
myEmitter.emit("logout", "Vastika");

//exit
myEmitter.on("exit", () => {
  console.log("Exiting application...");
});
myEmitter.emit("exit");

