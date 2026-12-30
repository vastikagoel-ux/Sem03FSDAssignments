const express = require("express");
const app = express();
app.use(express.json());

let students = [
  { id: "1", name: "Deepak Dhull", branch: "CSE", semester: 3, cgpa: 8.4 },
];
let nextId = 2;

app.get("/student", (req, res) => res.json(students));

app.post("/student", (req, res) => {
  const student = { id: String(nextId++), ...req.body };
  students.push(student);
  res.status(201).json(student);
});

app.listen(4000, () => console.log("http://localhost:4000/student"));
