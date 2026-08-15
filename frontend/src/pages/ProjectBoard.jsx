import React, { useState, useEffect, useContext } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import axios from 'axios';
import { io } from 'socket.io-client';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import toast, { Toaster } from 'react-hot-toast';
import { MessageSquare, MoreHorizontal, UserPlus } from 'lucide-react';
import TaskModal from '../components/TaskModal';

const COLUMNS = ['Todo', 'In Progress', 'Done'];

const ProjectBoard = () => {
  const { id } = useParams();
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  
  const [tasks, setTasks] = useState({
    'Todo': [],
    'In Progress': [],
    'Done': []
  });
  const [projectInfo, setProjectInfo] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDesc, setNewTaskDesc] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState('Medium');
  const [newTaskAssignee, setNewTaskAssignee] = useState('');
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  
  // Setup Socket
  useEffect(() => {
    const socket = io('http://localhost:5001');
    
    socket.emit('join_project', id);
    
    socket.on('task_created', (newTask) => {
      setTasks(prev => {
        const status = newTask.status || 'Todo';
        if (newTask.createdBy !== user._id) {
          toast(`New task: ${newTask.title}`, { icon: '✨' });
        }
        return {
          ...prev,
          [status]: [...prev[status], newTask]
        };
      });
    });

    socket.on('task_updated', (updatedTask) => {
      setTasks(prev => {
        const newState = {
          'Todo': prev['Todo'].filter(t => t._id !== updatedTask._id),
          'In Progress': prev['In Progress'].filter(t => t._id !== updatedTask._id),
          'Done': prev['Done'].filter(t => t._id !== updatedTask._id)
        };
        newState[updatedTask.status].push(updatedTask);
        return newState;
      });
    });

    socket.on('task_deleted', (taskId) => {
      setTasks(prev => {
        const newState = {
          'Todo': prev['Todo'].filter(t => t._id !== taskId),
          'In Progress': prev['In Progress'].filter(t => t._id !== taskId),
          'Done': prev['Done'].filter(t => t._id !== taskId)
        };
        return newState;
      });
      toast('A task was deleted');
    });

    socket.on('comment_added', (comment) => {
       if (comment.user._id !== user._id) {
         toast.success(`${comment.user.name} commented on a task`);
       }
    });

    return () => {
      socket.disconnect();
    };
  }, [id, user._id]);

  useEffect(() => {
    fetchProjectDetails();
    fetchTasks();
  }, [id]);

  const fetchProjectDetails = async () => {
    try {
      const config = { headers: { Authorization: `Bearer ${user.token}` } };
      const { data } = await axios.get('http://localhost:5001/api/projects', config);
      const proj = data.find(p => p._id === id);
      if (proj) setProjectInfo(proj);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchTasks = async () => {
    try {
      const config = { headers: { Authorization: `Bearer ${user.token}` } };
      const { data } = await axios.get(`http://localhost:5001/api/tasks/project/${id}`, config);
      
      const categorized = { 'Todo': [], 'In Progress': [], 'Done': [] };
      data.forEach(task => {
        if (categorized[task.status]) categorized[task.status].push(task);
      });
      setTasks(categorized);
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    try {
      const config = { headers: { Authorization: `Bearer ${user.token}` } };
      await axios.post('http://localhost:5001/api/tasks', {
        title: newTaskTitle,
        description: newTaskDesc,
        project: id,
        status: 'Todo',
        priority: newTaskPriority,
        assignees: newTaskAssignee ? [newTaskAssignee] : []
      }, config);
      
      setShowCreateModal(false);
      setNewTaskTitle('');
      setNewTaskDesc('');
      setNewTaskPriority('Medium');
      setNewTaskAssignee('');
      toast.success('Task created successfully');
    } catch (err) {
      toast.error('Failed to create task');
      console.error(err);
    }
  };

  const handleInviteMember = async (e) => {
    e.preventDefault();
    try {
      const config = { headers: { Authorization: `Bearer ${user.token}` } };
      await axios.post(`http://localhost:5001/api/projects/${id}/invite`, {
        email: inviteEmail
      }, config);
      
      setShowInviteModal(false);
      setInviteEmail('');
      toast.success('Member invited successfully!');
      fetchProjectDetails();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to invite member');
    }
  };

  const onDragEnd = async (result) => {
    const { destination, source, draggableId } = result;

    // Dropped outside the list
    if (!destination) return;

    // Dropped in the same place
    if (destination.droppableId === source.droppableId && destination.index === source.index) return;

    const sourceStatus = source.droppableId;
    const destStatus = destination.droppableId;

    // Optimistic UI update
    const sourceTasks = Array.from(tasks[sourceStatus]);
    const destTasks = sourceStatus === destStatus ? sourceTasks : Array.from(tasks[destStatus]);
    
    const [movedTask] = sourceTasks.splice(source.index, 1);
    movedTask.status = destStatus;
    destTasks.splice(destination.index, 0, movedTask);

    setTasks(prev => ({
      ...prev,
      [sourceStatus]: sourceTasks,
      [destStatus]: destTasks
    }));

    // If moved to a different column, update backend
    if (sourceStatus !== destStatus) {
      try {
        const config = { headers: { Authorization: `Bearer ${user.token}` } };
        await axios.put(`http://localhost:5001/api/tasks/${draggableId}`, {
          status: destStatus
        }, config);
      } catch (err) {
        toast.error('Failed to update task status');
        // Rollback state in a real app
        fetchTasks();
      }
    }
  };

  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'High': return 'var(--danger)';
      case 'Medium': return 'var(--accent-color)';
      case 'Low': return 'var(--success)';
      default: return 'var(--text-secondary)';
    }
  };

  return (
    <div className="container" style={{ paddingTop: '2rem', height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Toaster position="bottom-right" />
      <header className="flex justify-between items-center" style={{ marginBottom: '2rem' }}>
        <div className="flex items-center gap-4">
          <button onClick={() => navigate('/')} style={{ background: 'var(--bg-card)', color: 'var(--text-primary)', padding: '0.5rem 1rem', borderRadius: 'var(--border-radius-sm)' }}>
            &larr; Back
          </button>
          <h2>{projectInfo ? projectInfo.name : 'Loading Project...'}</h2>
        </div>
        <div className="flex gap-2">
          <button className="btn-primary" style={{ background: 'var(--bg-card)', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }} onClick={() => setShowInviteModal(true)}>
            <UserPlus size={16} /> Invite
          </button>
          <button className="btn-primary" onClick={() => setShowCreateModal(true)}>+ New Task</button>
        </div>
      </header>

      <div style={{ flex: 1, overflowX: 'auto', paddingBottom: '1rem' }}>
        <DragDropContext onDragEnd={onDragEnd}>
          <div style={{ display: 'flex', gap: '1.5rem', height: '100%' }}>
            {COLUMNS.map(status => (
              <div key={status} style={{ flex: 1, minWidth: '320px', display: 'flex', flexDirection: 'column' }}>
                <h3 style={{ marginBottom: '1rem', color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  {status} 
                  <span style={{ background: 'var(--bg-card)', padding: '0.2rem 0.6rem', borderRadius: '1rem', fontSize: '0.8rem', color: 'var(--text-primary)' }}>
                    {tasks[status].length}
                  </span>
                </h3>
                
                <Droppable droppableId={status}>
                  {(provided, snapshot) => (
                    <div 
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className="glass-panel" 
                      style={{ 
                        flex: 1, 
                        padding: '1rem', 
                        display: 'flex', 
                        flexDirection: 'column', 
                        gap: '1rem', 
                        overflowY: 'auto',
                        background: snapshot.isDraggingOver ? 'rgba(59, 130, 246, 0.1)' : 'rgba(30, 41, 59, 0.7)',
                        transition: 'background 0.2s ease'
                      }}
                    >
                      {tasks[status].map((task, index) => (
                        <Draggable key={task._id} draggableId={task._id} index={index}>
                          {(provided, snapshot) => (
                            <div 
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              {...provided.dragHandleProps}
                              onClick={() => setSelectedTask(task)}
                              style={{ 
                                background: 'var(--bg-primary)', 
                                padding: '1.25rem', 
                                borderRadius: 'var(--border-radius-md)', 
                                border: snapshot.isDragging ? '1px solid var(--accent-color)' : '1px solid var(--bg-card)',
                                boxShadow: snapshot.isDragging ? 'var(--shadow-lg)' : 'var(--shadow-sm)',
                                cursor: 'pointer',
                                ...provided.draggableProps.style 
                              }}
                            >
                              <div className="flex justify-between items-start" style={{ marginBottom: '0.75rem' }}>
                                <div style={{ 
                                  fontSize: '0.75rem', 
                                  fontWeight: '600', 
                                  padding: '0.2rem 0.5rem', 
                                  borderRadius: '4px',
                                  backgroundColor: `${getPriorityColor(task.priority)}20`,
                                  color: getPriorityColor(task.priority)
                                }}>
                                  {task.priority || 'Medium'}
                                </div>
                                <MoreHorizontal size={16} color="var(--text-secondary)" />
                              </div>
                              <h4 style={{ marginBottom: '0.5rem', fontSize: '1rem' }}>{task.title}</h4>
                              <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '1rem', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                                {task.description}
                              </p>
                              
                              <div className="flex justify-between items-center" style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--bg-card)' }}>
                                <div className="flex items-center gap-1" style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                                  <MessageSquare size={14} />
                                  <span>View Comments</span>
                                </div>
                              </div>
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
              </div>
            ))}
          </div>
        </DragDropContext>
      </div>

      {showCreateModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.8)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 50 }}>
          <div className="glass-panel" style={{ padding: '2rem', width: '90%', maxWidth: '500px' }}>
            <h3 style={{ marginBottom: '1.5rem' }}>Create New Task</h3>
            <form onSubmit={handleCreateTask} className="flex flex-col gap-4">
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>Task Title</label>
                <input type="text" value={newTaskTitle} onChange={e => setNewTaskTitle(e.target.value)} required />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>Description</label>
                <textarea value={newTaskDesc} onChange={e => setNewTaskDesc(e.target.value)} rows="3"></textarea>
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>Priority</label>
                <select 
                  value={newTaskPriority} 
                  onChange={e => setNewTaskPriority(e.target.value)}
                  style={{ 
                    width: '100%', 
                    padding: '0.75rem', 
                    background: 'var(--bg-secondary)', 
                    color: 'var(--text-primary)', 
                    border: '1px solid var(--bg-card)', 
                    borderRadius: 'var(--border-radius-md)' 
                  }}
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>Assign To</label>
                <select 
                  value={newTaskAssignee} 
                  onChange={e => setNewTaskAssignee(e.target.value)}
                  style={{ 
                    width: '100%', 
                    padding: '0.75rem', 
                    background: 'var(--bg-secondary)', 
                    color: 'var(--text-primary)', 
                    border: '1px solid var(--bg-card)', 
                    borderRadius: 'var(--border-radius-md)' 
                  }}
                >
                  <option value="">Unassigned</option>
                  {projectInfo?.members?.map(member => (
                    <option key={member._id} value={member._id}>{member.name}</option>
                  ))}
                </select>
              </div>
              <div className="flex justify-between" style={{ marginTop: '1rem' }}>
                <button type="button" onClick={() => setShowCreateModal(false)} style={{ background: 'transparent', color: 'var(--text-secondary)' }}>Cancel</button>
                <button type="submit" className="btn-primary">Create Task</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showInviteModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.8)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 50 }}>
          <div className="glass-panel" style={{ padding: '2rem', width: '90%', maxWidth: '400px' }}>
            <h3 style={{ marginBottom: '1.5rem' }}>Invite a Team Member</h3>
            <form onSubmit={handleInviteMember} className="flex flex-col gap-4">
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>Member's Email</label>
                <input type="email" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} required placeholder="teammate@example.com" />
              </div>
              <div className="flex justify-between" style={{ marginTop: '1rem' }}>
                <button type="button" onClick={() => setShowInviteModal(false)} style={{ background: 'transparent', color: 'var(--text-secondary)' }}>Cancel</button>
                <button type="submit" className="btn-primary">Send Invite</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedTask && (
        <TaskModal 
          task={selectedTask} 
          onClose={() => setSelectedTask(null)} 
          user={user} 
          projectId={id}
          projectMembers={projectInfo?.members || []}
        />
      )}
    </div>
  );
};

export default ProjectBoard;
