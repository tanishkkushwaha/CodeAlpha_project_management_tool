import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Send, X, Trash2 } from 'lucide-react';
import { io } from 'socket.io-client';
import toast from 'react-hot-toast';

const TaskModal = ({ task, onClose, user, projectId, projectMembers }) => {
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [assigneeId, setAssigneeId] = useState(task.assignees && task.assignees.length > 0 ? task.assignees[0]._id || task.assignees[0] : '');

  useEffect(() => {
    fetchComments();
    
    const socket = io('http://localhost:5001');
    socket.emit('join_project', projectId);
    
    socket.on('comment_added', (comment) => {
      if (comment.task === task._id) {
        setComments(prev => [...prev, comment]);
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [task._id, projectId]);

  const fetchComments = async () => {
    try {
      const config = { headers: { Authorization: `Bearer ${user.token}` } };
      const { data } = await axios.get(`http://localhost:5001/api/comments/task/${task._id}`, config);
      setComments(data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    
    try {
      const config = { headers: { Authorization: `Bearer ${user.token}` } };
      await axios.post('http://localhost:5001/api/comments', {
        text: newComment,
        task: task._id
      }, config);
      
      setNewComment('');
      // Socket will add the comment to the list
    } catch (err) {
      console.error(err);
    }
  };

  const handleAssigneeChange = async (e) => {
    const newAssigneeId = e.target.value;
    setAssigneeId(newAssigneeId);
    try {
      const config = { headers: { Authorization: `Bearer ${user.token}` } };
      await axios.put(`http://localhost:5001/api/tasks/${task._id}`, {
        assignees: newAssigneeId ? [newAssigneeId] : []
      }, config);
      toast.success('Assignee updated');
    } catch (err) {
      toast.error('Failed to update assignee');
    }
  };

  const handleDeleteTask = async () => {
    if (!window.confirm('Are you sure you want to delete this task?')) return;
    try {
      const config = { headers: { Authorization: `Bearer ${user.token}` } };
      await axios.delete(`http://localhost:5001/api/tasks/${task._id}`, config);
      toast.success('Task deleted');
      onClose();
    } catch (err) {
      toast.error('Failed to delete task');
    }
  };

  return (
    <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.8)', display: 'flex', justifyContent: 'flex-end', zIndex: 100 }}>
      <div className="glass-panel" style={{ width: '100%', maxWidth: '500px', height: '100vh', borderRadius: '0', borderLeft: '1px solid var(--bg-card)', display: 'flex', flexDirection: 'column' }}>
        
        <header className="flex justify-between items-center" style={{ padding: '1.5rem', borderBottom: '1px solid var(--bg-card)' }}>
          <h3 style={{ fontSize: '1.25rem' }}>Task Details</h3>
          <div className="flex gap-4 items-center">
            <button onClick={handleDeleteTask} style={{ background: 'transparent', color: 'var(--danger)', display: 'flex', alignItems: 'center' }} title="Delete Task">
              <Trash2 size={20} />
            </button>
            <button onClick={onClose} style={{ background: 'transparent', color: 'var(--text-secondary)' }}>
              <X size={24} />
            </button>
          </div>
        </header>

        <div style={{ padding: '1.5rem', flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div>
            <h2 style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>{task.title}</h2>
            <div className="flex gap-2 items-center" style={{ marginBottom: '1rem' }}>
              <span style={{ fontSize: '0.85rem', padding: '0.2rem 0.6rem', background: 'var(--bg-card)', borderRadius: '4px' }}>
                {task.status}
              </span>
              <span style={{ fontSize: '0.85rem', padding: '0.2rem 0.6rem', background: 'var(--bg-secondary)', color: 'var(--accent-color)', borderRadius: '4px' }}>
                Priority: {task.priority || 'Medium'}
              </span>
            </div>
            
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginRight: '1rem' }}>Assigned To:</label>
              <select 
                value={assigneeId} 
                onChange={handleAssigneeChange}
                style={{ 
                  padding: '0.4rem', 
                  background: 'var(--bg-secondary)', 
                  color: 'var(--text-primary)', 
                  border: '1px solid var(--bg-card)', 
                  borderRadius: 'var(--border-radius-sm)',
                  fontSize: '0.85rem'
                }}
              >
                <option value="">Unassigned</option>
                {projectMembers?.map(member => (
                  <option key={member._id} value={member._id}>{member.name}</option>
                ))}
              </select>
            </div>

            <p style={{ color: 'var(--text-secondary)', lineHeight: '1.6' }}>
              {task.description || 'No description provided.'}
            </p>
          </div>

          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', borderTop: '1px solid var(--bg-card)', paddingTop: '1.5rem' }}>
            <h4 style={{ marginBottom: '1rem' }}>Comments ({comments.length})</h4>
            
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '1rem' }}>
              {comments.map((c, i) => (
                <div key={i} style={{ background: 'var(--bg-primary)', padding: '1rem', borderRadius: 'var(--border-radius-md)' }}>
                  <div className="flex justify-between items-center" style={{ marginBottom: '0.5rem' }}>
                    <strong style={{ fontSize: '0.9rem', color: 'var(--accent-color)' }}>{c.user?.name || 'Unknown'}</strong>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                      {new Date(c.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p style={{ fontSize: '0.9rem' }}>{c.text}</p>
                </div>
              ))}
              {comments.length === 0 && (
                <p style={{ color: 'var(--text-secondary)', textAlign: 'center', marginTop: '2rem' }}>No comments yet. Start the conversation!</p>
              )}
            </div>
          </div>
        </div>

        <div style={{ padding: '1.5rem', borderTop: '1px solid var(--bg-card)', background: 'var(--bg-primary)' }}>
          <form onSubmit={handleAddComment} className="flex gap-2">
            <input 
              type="text" 
              placeholder="Write a comment..." 
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              style={{ flex: 1 }}
            />
            <button type="submit" className="btn-primary" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 1rem' }}>
              <Send size={18} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default TaskModal;
