#!/usr/bin/env node
/**
 * User management CLI
 * Usage:
 *   node scripts/manage-users.js list
 *   node scripts/manage-users.js add <email> <password> [username]
 *   node scripts/manage-users.js passwd <email> <newpassword>
 *   node scripts/manage-users.js delete <email>
 */

const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');

const usersFile = path.join(__dirname, '../data/users.json');

function readUsers() {
  if (!fs.existsSync(usersFile)) return [];
  return JSON.parse(fs.readFileSync(usersFile, 'utf8'));
}

function writeUsers(users) {
  fs.writeFileSync(usersFile, JSON.stringify(users, null, 2));
}

const [,, cmd, arg1, arg2, arg3] = process.argv;

async function main() {
  switch (cmd) {
    case 'list': {
      const users = readUsers();
      if (users.length === 0) {
        console.log('No users found.');
        break;
      }
      console.log(`\n${'ID'.padEnd(15)} ${'Username'.padEnd(20)} ${'Email'.padEnd(30)} Created`);
      console.log('-'.repeat(80));
      users.forEach(u => {
        console.log(`${String(u.id).padEnd(15)} ${u.username.padEnd(20)} ${u.email.padEnd(30)} ${u.createdAt}`);
      });
      console.log(`\nTotal: ${users.length} user(s)\n`);
      break;
    }

    case 'add': {
      const email = arg1, password = arg2, username = arg3 || arg1.split('@')[0];
      if (!email || !password) {
        console.error('Usage: add <email> <password> [username]');
        process.exit(1);
      }
      const users = readUsers();
      if (users.find(u => u.email === email)) {
        console.error(`Error: Email "${email}" already exists.`);
        process.exit(1);
      }
      const passwordHash = await bcrypt.hash(password, 10);
      users.push({ id: Date.now(), username, email, passwordHash, createdAt: new Date().toISOString() });
      writeUsers(users);
      console.log(`✓ User "${username}" (${email}) created.`);
      break;
    }

    case 'passwd': {
      const email = arg1, newPassword = arg2;
      if (!email || !newPassword) {
        console.error('Usage: passwd <email> <newpassword>');
        process.exit(1);
      }
      const users = readUsers();
      const user = users.find(u => u.email === email);
      if (!user) {
        console.error(`Error: User "${email}" not found.`);
        process.exit(1);
      }
      user.passwordHash = await bcrypt.hash(newPassword, 10);
      writeUsers(users);
      console.log(`✓ Password updated for "${email}".`);
      break;
    }

    case 'delete': {
      const email = arg1;
      if (!email) {
        console.error('Usage: delete <email>');
        process.exit(1);
      }
      const users = readUsers();
      const idx = users.findIndex(u => u.email === email);
      if (idx === -1) {
        console.error(`Error: User "${email}" not found.`);
        process.exit(1);
      }
      const [removed] = users.splice(idx, 1);
      writeUsers(users);
      console.log(`✓ User "${removed.username}" (${email}) deleted.`);
      break;
    }

    default:
      console.log(`
User Management CLI
-------------------
Commands:
  list                          - List all users
  add <email> <password> [name] - Add a new user
  passwd <email> <newpassword>  - Change user password
  delete <email>                - Delete a user

Examples:
  node scripts/manage-users.js list
  node scripts/manage-users.js add john@company.com MyPass123 john
  node scripts/manage-users.js passwd john@company.com NewPass456
  node scripts/manage-users.js delete john@company.com
`);
  }
}

main().catch(err => { console.error(err.message); process.exit(1); });
