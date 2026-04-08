const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const driver = require('../db/neo4j');

// Register
router.post('/register', async (req, res) => {
  const { name, email, password, regNo } = req.body;
  const session = driver.session({ database: process.env.NEO4J_DATABASE });
  try {
    const hashed = await bcrypt.hash(password, 10);
    await session.run(
      `CREATE (s:Student {id: randomUUID(), name: $name, email: $email, password: $password, regNo: $regNo})`,
      { name, email, password: hashed, regNo }
    );
    res.json({ message: 'Registered successfully!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    session.close();
  }
});

// Login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  const session = driver.session({ database: process.env.NEO4J_DATABASE });
  try {
    const result = await session.run(
      `MATCH (s:Student {email: $email}) RETURN s`,
      { email }
    );
    if (result.records.length === 0)
      return res.status(404).json({ error: 'User not found' });

    const student = result.records[0].get('s').properties;
    const valid = await bcrypt.compare(password, student.password);
    if (!valid) return res.status(401).json({ error: 'Wrong password' });

    const token = jwt.sign({ id: student.id, email: student.email }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, name: student.name });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    session.close();
  }
});

module.exports = router;