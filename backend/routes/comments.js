const express = require('express');
const router = express.Router();
const Comment = require('../models/Comment');
const Task = require('../models/Task');
const { protect } = require('../middleware/auth');

// Get comments for a task
router.get('/task/:taskId', protect, async (req, res) => {
  try {
    const comments = await Comment.find({ task: req.params.taskId }).populate('user', 'name email');
    res.json(comments);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Add a comment to a task
router.post('/', protect, async (req, res) => {
  try {
    const { text, task } = req.body;
    
    // Check if task exists
    const taskObj = await Task.findById(task);
    if (!taskObj) {
      return res.status(404).json({ message: 'Task not found' });
    }

    const comment = new Comment({
      text,
      task,
      user: req.user._id
    });
    
    const createdComment = await comment.save();
    await createdComment.populate('user', 'name email');
    
    // Emit WebSocket event
    req.io.to(taskObj.project.toString()).emit('comment_added', createdComment);
    
    res.status(201).json(createdComment);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
