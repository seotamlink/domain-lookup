const express = require('express');
const bcrypt  = require('bcryptjs');
const fs      = require('fs');
const path    = require('path');
const adminAuth = require('../middleware/adminAuth');

const router    = express.Router();
const usersFile = path.join(__dirname, '../data/users.json');

function readUsers()        { return JSON.parse(fs.readFileSync(usersFile, 'utf8')); }
function writeUsers(users)  { fs.writeFileSync(usersFile, JSON.stringify(users, null, 2)); }

// All routes require admin
router.use(adminAuth);

// GET /api/admin/users
router.get('/users', (req, res) => {
  const users = readUsers().map(({ passwordHash, ...u }) => u);
  res.json(users);
});

// POST /api/admin/users  — create user
router.post('/users', async (req, res) => {
  const { username, email, password, role = 'user' } = req.body;
  if (!username || !email || !password)
    return res.status(400).json({ message: 'username, email and password are required' });
  if (!['admin', 'user'].includes(role))
    return res.status(400).json({ message: 'role must be admin or user' });

  const users = readUsers();
  if (users.find(u => u.email === email))
    return res.status(409).json({ message: 'Email already exists' });

  const newUser = {
    id: Date.now(),
    username, email,
    passwordHash: await bcrypt.hash(password, 10),
    role,
    createdAt: new Date().toISOString(),
  };
  users.push(newUser);
  writeUsers(users);
  const { passwordHash, ...safe } = newUser;
  res.status(201).json(safe);
});

// PUT /api/admin/users/:id — update role or password
router.put('/users/:id', async (req, res) => {
  const id = parseInt(req.params.id);
  const { password, role } = req.body;

  const users = readUsers();
  const idx = users.findIndex(u => u.id === id);
  if (idx === -1) return res.status(404).json({ message: 'User not found' });

  // Prevent removing last admin
  if (role && role !== 'admin' && users[idx].role === 'admin') {
    const adminCount = users.filter(u => u.role === 'admin').length;
    if (adminCount <= 1) return res.status(400).json({ message: 'Cannot demote the last admin' });
  }

  if (role) users[idx].role = role;
  if (password) users[idx].passwordHash = await bcrypt.hash(password, 10);

  writeUsers(users);
  const { passwordHash, ...safe } = users[idx];
  res.json(safe);
});

// DELETE /api/admin/users/:id
router.delete('/users/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const users = readUsers();
  const idx = users.findIndex(u => u.id === id);
  if (idx === -1) return res.status(404).json({ message: 'User not found' });

  // Prevent deleting last admin
  if (users[idx].role === 'admin') {
    const adminCount = users.filter(u => u.role === 'admin').length;
    if (adminCount <= 1) return res.status(400).json({ message: 'Cannot delete the last admin' });
  }

  // Prevent self-delete
  if (users[idx].id === req.user.id)
    return res.status(400).json({ message: 'Cannot delete your own account' });

  users.splice(idx, 1);
  writeUsers(users);
  res.json({ message: 'User deleted' });
});

// GET /api/admin/stats
router.get('/stats', (req, res) => {
  const users = readUsers();
  res.json({
    totalUsers: users.length,
    admins: users.filter(u => u.role === 'admin').length,
    uptime: Math.floor(process.uptime()),
    memoryMB: Math.round(process.memoryUsage().rss / 1024 / 1024),
    nodeVersion: process.version,
    users: users.map(({ passwordHash, ...u }) => u),
  });
});

module.exports = router;
