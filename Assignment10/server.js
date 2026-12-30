require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const cron = require('node-cron');
const nodemailer = require('nodemailer');

const app = express();
app.set('view engine', 'ejs');
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

app.use(session({
  secret: process.env.SESSION_SECRET || 'secret123',
  resave: false,
  saveUninitialized: false
}));

// Connect to MongoDB
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('MongoDB Connected!'))
  .catch(err => console.log('MongoDB Error:', err));

// Database Models
const userSchema = new mongoose.Schema({
  name: String,
  email: { type: String, unique: true },
  password: String
});
const User = mongoose.model('User', userSchema);

const habitSchema = new mongoose.Schema({
  userId: mongoose.Schema.Types.ObjectId,
  name: String,
  goal: { type: String, default: 'Daily' }, // Daily or Weekly
  doneDates: [String] // e.g., ['2026-12-22']
});
const Habit = mongoose.model('Habit', habitSchema);

// Helper: Today's date as YYYY-MM-DD
const getToday = () => new Date().toISOString().split('T')[0];

// Helper: Calculate current streak
function getStreak(dates) {
  let streak = 0;
  let d = new Date();
  while (dates.includes(d.toISOString().split('T')[0])) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

// Middleware to protect pages (User must be logged in)
function requireLogin(req, res, next) {
  if (!req.session.userId) return res.redirect('/login');
  next();
}

// --- ROUTES ---
app.get('/', (req, res) => res.render('index', { user: req.session.userName }));
app.get('/about', (req, res) => res.render('about', { user: req.session.userName, msg: null }));
app.post('/contact', (req, res) => {
  res.render('about', { user: req.session.userName, msg: 'Message received! Thank you.' });
});

// Auth Routes
app.get('/register', (req, res) => res.render('register', { user: null, error: null }));
app.post('/register', async (req, res) => {
  try {
    const hashedPassword = await bcrypt.hash(req.body.password, 10);
    await User.create({ name: req.body.name, email: req.body.email, password: hashedPassword });
    res.redirect('/login');
  } catch (err) {
    res.render('register', { user: null, error: 'Email already exists!' });
  }
});

app.get('/login', (req, res) => res.render('login', { user: null, error: null }));
app.post('/login', async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  if (user && await bcrypt.compare(req.body.password, user.password)) {
    req.session.userId = user._id;
    req.session.userName = user.name;
    return res.redirect('/tracker');
  }
  res.render('login', { user: null, error: 'Wrong email or password!' });
});

app.get('/logout', (req, res) => {
  req.session.destroy();
  res.redirect('/');
});

// Tracker Routes
app.get('/tracker', requireLogin, async (req, res) => {
  const habits = await Habit.find({ userId: req.session.userId });
  const today = getToday();
  const completedCount = habits.filter(h => h.doneDates.includes(today)).length;
  const percent = habits.length ? Math.round((completedCount / habits.length) * 100) : 0;

  // Last 7 days array for visual boxes
  const last7Days = [];
  for (let i = 6; i >= 0; i--) {
    let d = new Date();
    d.setDate(d.getDate() - i);
    last7Days.push(d.toISOString().split('T')[0]);
  }

  const formattedHabits = habits.map(h => ({
    _id: h._id,
    name: h.name,
    goal: h.goal,
    doneDates: h.doneDates,
    doneToday: h.doneDates.includes(today),
    streak: getStreak(h.doneDates)
  }));

  res.render('tracker', { user: req.session.userName, habits: formattedHabits, percent, last7Days });
});

app.post('/habits/add', requireLogin, async (req, res) => {
  if (req.body.name.trim()) {
    await Habit.create({
      userId: req.session.userId,
      name: req.body.name.trim(),
      goal: req.body.goal,
      doneDates: []
    });
  }
  res.redirect('/tracker');
});

app.post('/habits/toggle/:id', requireLogin, async (req, res) => {
  const habit = await Habit.findById(req.params.id);
  const today = getToday();
  if (habit.doneDates.includes(today)) {
    habit.doneDates = habit.doneDates.filter(d => d !== today);
  } else {
    habit.doneDates.push(today);
  }
  await habit.save();
  res.redirect('/tracker');
});

app.post('/habits/delete/:id', requireLogin, async (req, res) => {
  await Habit.findByIdAndDelete(req.params.id);
  res.redirect('/tracker');
});

// Dashboard Charts Route (Weekly, Monthly, Yearly)
app.get('/dashboard', requireLogin, async (req, res) => {
  const habits = await Habit.find({ userId: req.session.userId });

  // 1. Weekly Data (Last 7 days)
  const weeklyLabels = [], weeklyData = [];
  for (let i = 6; i >= 0; i--) {
    let d = new Date();
    d.setDate(d.getDate() - i);
    let dateStr = d.toISOString().split('T')[0];
    weeklyLabels.push(dateStr.slice(5)); // MM-DD
    weeklyData.push(habits.filter(h => h.doneDates.includes(dateStr)).length);
  }

  // 2. Monthly Data (Last 30 days total completed vs missed)
  let monthlyDone = 0;
  for (let i = 0; i < 30; i++) {
    let d = new Date();
    d.setDate(d.getDate() - i);
    let dateStr = d.toISOString().split('T')[0];
    monthlyDone += habits.filter(h => h.doneDates.includes(dateStr)).length;
  }
  const monthlyTotalPossible = habits.length * 30;
  const monthlyMissed = Math.max(0, monthlyTotalPossible - monthlyDone);

  // 3. Yearly Data (Completions per month Jan-Dec)
  const currentYear = new Date().getFullYear().toString();
  const yearlyData = new Array(12).fill(0);
  habits.forEach(h => {
    h.doneDates.forEach(d => {
      if (d.startsWith(currentYear)) {
        const monthIndex = parseInt(d.split('-')[1], 10) - 1;
        yearlyData[monthIndex]++;
      }
    });
  });

  res.render('dashboard', {
    user: req.session.userName,
    weeklyLabels, weeklyData,
    monthlyDone, monthlyMissed,
    yearlyData
  });
});

// --- AUTOMATED REMINDER (node-cron + nodemailer) ---
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS }
});

// Runs every day at 8:00 PM ('0 20 * * *')
cron.schedule('0 20 * * *', async () => {
  console.log('Running daily habit reminder check...');
  const today = getToday();
  const users = await User.find();

  for (const user of users) {
    const habits = await Habit.find({ userId: user._id });
    const incomplete = habits.filter(h => !h.doneDates.includes(today));
    if (incomplete.length > 0) {
      const text = `Hi ${user.name}, you have ${incomplete.length} habits left for today! Don't break your streak.`;
      if (process.env.EMAIL_USER && process.env.EMAIL_USER !== 'your_gmail@gmail.com') {
        await transporter.sendMail({
          from: process.env.EMAIL_USER,
          to: user.email,
          subject: 'StreakUp Daily Reminder',
          text
        }).catch(e => console.log('Email failed:', e.message));
      } else {
        console.log(`[SIMULATED EMAIL to ${user.email}]: ${text}`);
      }
    }
  }
});

app.listen(process.env.PORT || 3000, () => {
  console.log(`StreakUp running at http://localhost:${process.env.PORT || 3000}`);
});