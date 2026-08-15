const express = require('express');
const router = express.Router();
const Task = require('../models/Task');
const { protect } = require('../middleware/auth');

// Get tasks for a project
router.get('/project/:projectId', protect, async (req, res) => {
  try {
    const tasks = await Task.find({ project: req.params.projectId })
      .populate('assignees', 'name email')
      .populate('createdBy', 'name email');
    res.json(tasks);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Create a task
router.post('/', protect, async (req, res) => {
  try {
    const { title, description, project, status, priority, assignees } = req.body;
    const task = new Task({
      title,
      description,
      project,
      status: status || 'Todo',
      priority: priority || 'Medium',
      createdBy: req.user._id,
      assignees: assignees || []
    });
    const createdTask = await task.save();
    
    await createdTask.populate('assignees', 'name email');
    await createdTask.populate('createdBy', 'name email');

    // Emit WebSocket event
    req.io.to(project).emit('task_created', createdTask);
    
    res.status(201).json(createdTask);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Update a task (e.g. moving between statuses)
router.put('/:id', protect, async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: 'Task not found' });

    task.title = req.body.title || task.title;
    task.description = req.body.description || task.description;
    task.status = req.body.status || task.status;
    task.priority = req.body.priority || task.priority;
    
    if (req.body.assignees) {
      task.assignees = req.body.assignees;
    }

    await task.populate('assignees', 'name email');
    await task.populate('createdBy', 'name email');
    const updatedTask = await task.save();
    
    // Emit WebSocket event
    req.io.to(task.project.toString()).emit('task_updated', updatedTask);

    res.json(updatedTask);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Delete a task
router.delete('/:id', protect, async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: 'Task not found' });
    
    await Task.findByIdAndDelete(req.params.id);
    
    // Emit WebSocket event so all clients remove it
    req.io.to(task.project.toString()).emit('task_deleted', req.params.id);

    res.json({ message: 'Task removed' });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
