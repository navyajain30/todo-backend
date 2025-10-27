const express = require("express");
const session = require("express-session");
const bodyParser = require("body-parser");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = 3000;

// Middleware setup
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

app.use(
  session({
    secret: "todo-secret-key",
    resave: false,
    saveUninitialized: true,
  })
);

// Serve static frontend files
app.use(express.static("public"));

// File paths
const usersPath = path.join(__dirname, "users.json");
const todosPath = path.join(__dirname, "todos.json");

// ---------- Helper Functions ----------
function readJSON(filePath) {
  try {
    const data = fs.readFileSync(filePath, "utf-8");
    return data.trim() ? JSON.parse(data) : [];
  } catch (err) {
    return [];
  }
}

function writeJSON(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
}

// ---------- SIGNUP ----------
app.post("/signup", (req, res) => {
  const { username, password } = req.body;
  let users = readJSON(usersPath);

  if (users.find((u) => u.username === username)) {
    return res.send("⚠️ Username already exists! <a href='/signup.html'>Try again</a>");
  }

  const newUser = { id: Date.now(), username, password };
  users.push(newUser);
  writeJSON(usersPath, users);

  res.send("✅ Signup successful! <a href='/login.html'>Login here</a>");
});

// ---------- LOGIN ----------
app.post("/login", (req, res) => {
  const { username, password } = req.body;
  const users = readJSON(usersPath);

  const user = users.find(
    (u) => u.username === username && u.password === password
  );

  if (!user) {
    return res.send("❌ Invalid credentials! <a href='/login.html'>Try again</a>");
  }

  req.session.user = user;
  res.redirect("/dashboard.html");
});

// ---------- DASHBOARD ACCESS CONTROL ----------
app.get("/dashboard.html", (req, res, next) => {
  if (!req.session.user) {
    return res.redirect("/login.html");
  }
  next();
});

// ---------- LOGOUT ----------
app.get("/logout", (req, res) => {
  req.session.destroy(() => {
    res.redirect("/login.html");
  });
});

// ---------- TODOS API ----------

// Read todos
function readTodos() {
  return readJSON(todosPath);
}

// Write todos
function writeTodos(todos) {
  writeJSON(todosPath, todos);
}

// ✅ Get todos for a logged-in user
app.get("/todos", (req, res) => {
  if (!req.session.user) return res.status(403).json({ message: "Unauthorized" });
  const userId = req.session.user.id;
  const todos = readTodos().filter((t) => t.userId === userId);
  res.json(todos);
});

// ✅ Add new todo
app.post("/todos", (req, res) => {
  if (!req.session.user) return res.status(403).json({ message: "Unauthorized" });
  const { title } = req.body;

  if (!title) return res.status(400).json({ message: "Title is required" });

  const todos = readTodos();
  const newTodo = {
    id: Date.now(),
    userId: req.session.user.id,
    title,
    completed: false,
  };

  todos.push(newTodo);
  writeTodos(todos);
  res.json(newTodo);
});

// ✅ Update a todo (edit title or toggle completed)
app.put("/todos/:id", (req, res) => {
  if (!req.session.user) return res.status(403).json({ message: "Unauthorized" });
  const { id } = req.params;
  const { title, completed } = req.body;
  const todos = readTodos();

  const todo = todos.find(
    (t) => t.id == id && t.userId === req.session.user.id
  );
  if (!todo) return res.status(404).json({ message: "Todo not found" });

  if (title !== undefined) todo.title = title;
  if (completed !== undefined) todo.completed = completed;

  writeTodos(todos);
  res.json(todo);
});

// ✅ Delete a todo
app.delete("/todos/:id", (req, res) => {
  if (!req.session.user) return res.status(403).json({ message: "Unauthorized" });
  const { id } = req.params;
  let todos = readTodos();

  const beforeLength = todos.length;
  todos = todos.filter(
    (t) => !(t.id == id && t.userId === req.session.user.id)
  );

  if (todos.length === beforeLength)
    return res.status(404).json({ message: "Todo not found" });

  writeTodos(todos);
  res.json({ message: "Todo deleted" });
});

// ---------- DEFAULT ROUTE ----------
app.get("/", (req, res) => {
  res.redirect("/login.html");
});

// ---------- START SERVER ----------
app.listen(PORT, () => {
  console.log(`✅ Server running on http://localhost:${PORT}`);
});
