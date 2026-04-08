const express = require('express');
const router = express.Router();
const driver = require('../db/neo4j');
const authMiddleware = require('../middleware/auth');

// All routes need login
router.use(authMiddleware);

// GET all applications
router.get('/', async (req, res) => {
  const session = driver.session({ database: process.env.NEO4J_DATABASE });
  try {
    const result = await session.run(
      `MATCH (s:Student {id: $studentId})-[a:APPLIED_TO]->(c:Company)
       RETURN a, c.name AS company, c.location AS location
       ORDER BY a.appliedDate DESC`,
      { studentId: req.user.id }
    );
    const apps = result.records.map(r => ({
      ...r.get('a').properties,
      company: r.get('company'),
      location: r.get('location')
    }));
    res.json(apps);
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    session.close();
  }
});

// POST new application
router.post('/', async (req, res) => {
  const { company, role, status, location, stipend } = req.body;
  const session = driver.session({ database: process.env.NEO4J_DATABASE });
  try {
    await session.run(
      `MERGE (c:Company {name: $company})
       ON CREATE SET c.id = randomUUID(), c.location = $location
       WITH c
       MATCH (s:Student {id: $studentId})
       CREATE (s)-[:APPLIED_TO {
         id: randomUUID(), role: $role, status: $status,
         appliedDate: date(), stipend: $stipend
       }]->(c)`,
      { company, role, status, location, stipend: stipend || '', studentId: req.user.id }
    );
    res.json({ message: 'Application added!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    session.close();
  }
});

// PATCH update status
router.patch('/:id', async (req, res) => {
  const { status } = req.body;
  const session = driver.session({ database: process.env.NEO4J_DATABASE });
  try {
    await session.run(
      `MATCH ()-[a:APPLIED_TO {id: $id}]->() SET a.status = $status`,
      { id: req.params.id, status }
    );
    res.json({ message: 'Status updated!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    session.close();
  }
});

// DELETE application
router.delete('/:id', async (req, res) => {
  const session = driver.session({ database: process.env.NEO4J_DATABASE });
  try {
    await session.run(
      `MATCH ()-[a:APPLIED_TO {id: $id}]->() DELETE a`,
      { id: req.params.id }
    );
    res.json({ message: 'Deleted!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    session.close();
  }
});

module.exports = router;