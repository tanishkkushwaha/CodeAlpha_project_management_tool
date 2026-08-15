import React, { useState, useEffect, useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { FolderKanban, Users } from 'lucide-react';

const Dashboard = () => {
  const { user, logout } = useContext(AuthContext);
  const [projects, setProjects] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectDesc, setNewProjectDesc] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    fetchProjects();
  }, []);

  const fetchProjects = async () => {
    try {
      const config = { headers: { Authorization: `Bearer ${user.token}` } };
      const { data } = await axios.get('http://localhost:5001/api/projects', config);
      setProjects(data);
    } catch (error) {
      console.error('Failed to fetch projects');
    }
  };

  const handleCreateProject = async (e) => {
    e.preventDefault();
    try {
      const config = { headers: { Authorization: `Bearer ${user.token}` } };
      await axios.post('http://localhost:5001/api/projects', {
        name: newProjectName,
        description: newProjectDesc
      }, config);
      setShowModal(false);
      setNewProjectName('');
      setNewProjectDesc('');
      fetchProjects();
    } catch (error) {
      console.error('Failed to create project');
    }
  };

  const getInitials = (name) => {
    return name ? name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2) : 'U';
  };

  return (
    <div className="container" style={{ paddingTop: '2rem' }}>
      <header className="flex justify-between items-center" style={{ marginBottom: '3rem' }}>
        <div className="flex items-center gap-3">
          <div style={{ 
            width: '40px', 
            height: '40px', 
            borderRadius: '50%', 
            background: 'linear-gradient(135deg, var(--accent-color), #8b5cf6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 'bold',
            color: 'white'
          }}>
            {getInitials(user?.name)}
          </div>
          <h2>Welcome, {user?.name}</h2>
        </div>
        <button onClick={logout} style={{ background: 'var(--bg-card)', color: 'var(--text-primary)', padding: '0.5rem 1rem', borderRadius: 'var(--border-radius-sm)' }}>
          Logout
        </button>
      </header>

      <div className="flex justify-between items-center" style={{ marginBottom: '2rem' }}>
        <h3 className="flex items-center gap-2">
          <FolderKanban color="var(--accent-color)" />
          Your Projects
        </h3>
        <button className="btn-primary" onClick={() => setShowModal(true)}>+ New Project</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.5rem' }}>
        {projects.map(project => (
          <div 
            key={project._id} 
            className="glass-panel" 
            style={{ 
              padding: '1.5rem', 
              cursor: 'pointer', 
              transition: 'all 0.3s ease',
              display: 'flex',
              flexDirection: 'column'
            }}
            onClick={() => navigate(`/project/${project._id}`)}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-6px)';
              e.currentTarget.style.boxShadow = '0 20px 25px -5px rgb(0 0 0 / 0.3), 0 8px 10px -6px rgb(0 0 0 / 0.3)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = 'var(--shadow-lg)';
            }}
          >
            <h4 style={{ marginBottom: '0.75rem', fontSize: '1.25rem' }}>{project.name}</h4>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem', flex: 1, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
              {project.description || 'No description provided.'}
            </p>
            
            <div className="flex justify-between items-center" style={{ borderTop: '1px solid var(--bg-primary)', paddingTop: '1rem' }}>
              <div className="flex items-center gap-1" style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                <Users size={16} />
                <span>{project.members.length} Members</span>
              </div>
              
              <div className="flex" style={{ marginLeft: 'auto' }}>
                {project.members.slice(0, 3).map((member, i) => (
                  <div key={member._id || i} style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '50%',
                    background: 'var(--accent-color)',
                    border: '2px solid var(--bg-card)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '0.6rem',
                    fontWeight: 'bold',
                    marginLeft: i > 0 ? '-10px' : '0',
                    zIndex: 10 - i
                  }}>
                    {getInitials(member.name)}
                  </div>
                ))}
                {project.members.length > 3 && (
                  <div style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '50%',
                    background: 'var(--bg-secondary)',
                    border: '2px solid var(--bg-card)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '0.6rem',
                    fontWeight: 'bold',
                    marginLeft: '-10px',
                    zIndex: 0
                  }}>
                    +{project.members.length - 3}
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
        {projects.length === 0 && (
          <div style={{ color: 'var(--text-secondary)', gridColumn: '1 / -1', textAlign: 'center', padding: '3rem', border: '1px dashed var(--bg-card)', borderRadius: 'var(--border-radius-lg)' }}>
            No projects found. Create your first project to get started!
          </div>
        )}
      </div>

      {showModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.8)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 50 }}>
          <div className="glass-panel" style={{ padding: '2rem', width: '90%', maxWidth: '500px' }}>
            <h3 style={{ marginBottom: '1.5rem' }}>Create New Project</h3>
            <form onSubmit={handleCreateProject} className="flex flex-col gap-4">
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>Project Name</label>
                <input type="text" value={newProjectName} onChange={e => setNewProjectName(e.target.value)} required />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>Description</label>
                <textarea value={newProjectDesc} onChange={e => setNewProjectDesc(e.target.value)} rows="3"></textarea>
              </div>
              <div className="flex justify-between" style={{ marginTop: '1rem' }}>
                <button type="button" onClick={() => setShowModal(false)} style={{ background: 'transparent', color: 'var(--text-secondary)' }}>Cancel</button>
                <button type="submit" className="btn-primary">Create Project</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
