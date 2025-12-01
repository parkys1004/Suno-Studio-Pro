import React, { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { GoogleGenAI } from "@google/genai";

// --- Configuration ---
const genAI = new GoogleGenAI({ apiKey: process.env.API_KEY });

// --- Types ---
type ViewState = 'DASHBOARD' | 'STUDIO';
type StudioTab = 'CONCEPT' | 'STRUCTURE' | 'LYRICS' | 'SOUND' | 'ART' | 'EXPORT';

interface Project {
  id: string;
  title: string;
  genre: string;
  subGenre: string;
  mood: string;
  styleDescription: string;
  bpm: number;
  key: string;
  createdAt: number;
  
  // Generated Content
  concept?: string;
  generatedTitles: string[];
  structure: SongBlock[];
  lyrics: string;
  excludedThemes?: string; // Added Excluded Themes
  sunoPrompt: string;
  coverImage?: string;
  
  // Settings
  instruments: string[];
  vocalType: string;
  djName?: string;
}

interface SongBlock {
  id: string;
  type: 'Intro' | 'Verse' | 'Chorus' | 'Bridge' | 'Outro' | 'Drop' | 'Instrumental';
  description: string;
  duration: number; // visual representation width
}

// --- Constants ---
const GENRES = [
  { label: 'Salsa', subgenres: ['Salsa Dura', 'Salsa Romántica', 'Salsa Cubana'] },
  { label: 'Bachata', subgenres: ['Bachata Moderna', 'Bachata Sensual', 'Bachata Dominicana'] },
  { label: 'Reggaeton', subgenres: ['Old School', 'Modern', 'Dembow'] },
  { label: 'Pop', subgenres: ['K-Pop', 'Synth Pop', 'Acoustic Pop'] },
  { label: 'EDM', subgenres: ['House', 'Techno', 'Trance'] },
  { label: 'Ballad', subgenres: ['Piano Ballad', 'Power Ballad', 'Rock Ballad'] },
  { label: 'Custom', subgenres: [] } // Added Custom option
];

const MOODS = ['Happy', 'Dark', 'Romantic', 'Chill', 'Energetic', 'Melancholic', 'Sexy', 'Festive', 'Dreamy', 'Aggressive'];

// Expanded Instrument List
const INSTRUMENTS = [
  'Piano', 'Soft Piano', 'Synthesizer', 'Synth Pads', 'Organ',
  'Guitar', 'Requinto (Lead Guitar)', 'Rhythm Guitar', 'Acoustic Guitar', 'Electric Guitar FX', 'Bass', 'Strings',
  'Congas', 'Bongos', 'Timbales', 'Clave', 'Cowbell', 'Guiro', 'Guira', 'Maracas', 'Drums', 'Shaker',
  'Trumpet', 'Trombone', 'Saxophone', 'Brass Section',
  'Backing Vocals', 'Chorus', '808 Bass', 'Violin', 'Cello'
];

// Default Instrument Configurations per Genre
const GENRE_DEFAULTS: Record<string, string[]> = {
  'Salsa': [
    'Congas', 'Bongos', 'Timbales', 'Clave', 'Bass', 'Piano', 
    'Trumpet', 'Trombone', 'Saxophone', 'Cowbell', 'Guiro', 'Maracas', 'Backing Vocals'
  ],
  'Bachata': [
    'Requinto (Lead Guitar)', 'Rhythm Guitar', 'Bass', 'Bongos', 
    'Guira', 'Strings', 'Synth Pads', 'Soft Piano', 'Electric Guitar FX'
  ],
  'Reggaeton': ['Synthesizer', 'Dembow Beat (Drums)', 'Deep Bass', 'Piano'],
  'Pop': ['Drums', 'Bass', 'Synthesizer', 'Guitar', 'Piano', 'Backing Vocals'],
  'EDM': ['Synthesizer', 'Drum Machine', 'Bass', 'FX', 'Piano'],
  'Ballad': ['Piano', 'Strings', 'Acoustic Guitar', 'Bass'],
  'Custom': ['Drums', 'Bass', 'Piano', 'Synthesizer'] // Fallback
};

const BLOCK_SAMPLES: Record<string, string[]> = {
  'Intro': [
    'Instrumental build up',
    'Spoken word intro',
    'Drum solo start',
    'Atmospheric pad fade-in',
    'DJ Friendly Intro (Percussion only)'
  ],
  'Verse': [
    'Story begins, low energy',
    'Rhythmic vocal flow',
    'Melodic storytelling',
    'Rap verse with minimal beat',
    'Building tension'
  ],
  'Chorus': [
    'Main hook, high energy',
    'Anthemic sing-along',
    'Catchy melody repetition',
    'Harmonized vocals',
    'Powerful drop lead-in'
  ],
  'Bridge': [
    'Emotional slowdown',
    'Key change transition',
    'Instrumental breakdown',
    'Acapella section',
    'Build up to final chorus',
    'Montuno (Call & Response)'
  ],
  'Drop': [
    'High energy dance section',
    'Heavy bass drop',
    'Synth lead solo',
    'Percussion break'
  ],
  'Instrumental': [
    'Guitar Solo',
    'Piano Montuno',
    'Brass Mambo Section',
    'Synth Lead Solo',
    'Percussion Break'
  ],
  'Outro': [
    'Fade out',
    'Repeat chorus line',
    'Instrumental solo finish',
    'Abrupt ending',
    'DJ Friendly Outro (Beat loop)'
  ]
};

// --- Helper Components ---
const Icon = ({ name }: { name: string }) => <span className="material-symbols-outlined" style={{ fontSize: '1.2em', verticalAlign: 'bottom' }}>{name}</span>;

// --- Main App Component ---
const App = () => {
  const [view, setView] = useState<ViewState>('DASHBOARD');
  const [projects, setProjects] = useState<Project[]>([]);
  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null);
  
  // Auto-save state
  const [isLoaded, setIsLoaded] = useState(false);
  const [lastSaved, setLastSaved] = useState<number | null>(null);

  // Load projects from local storage on mount
  useEffect(() => {
    const saved = localStorage.getItem('suno_projects');
    if (saved) {
      try {
        setProjects(JSON.parse(saved));
      } catch (e) { console.error("Failed to load projects", e); }
    }
    setIsLoaded(true);
  }, []);

  const projectsRef = useRef(projects);
  useEffect(() => {
    projectsRef.current = projects;
  }, [projects]);

  // Auto-save logic
  useEffect(() => {
    if (!isLoaded) return;

    const saveToStorage = () => {
      localStorage.setItem('suno_projects', JSON.stringify(projectsRef.current));
      setLastSaved(Date.now());
      console.log('Auto-saved projects');
    };

    const intervalId = setInterval(saveToStorage, 60000); // 60 seconds

    const handleBeforeUnload = () => saveToStorage();
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      saveToStorage();
    };
  }, [isLoaded]);

  const createProject = (template: Partial<Project>) => {
    const genre = template.genre || 'Salsa';
    // Use fallback for Custom or unknown genres
    const defaultInstruments = GENRE_DEFAULTS[genre] || GENRE_DEFAULTS['Custom'];

    const newProject: Project = {
      id: Date.now().toString(),
      title: template.title || 'Untitled Project',
      genre: genre,
      subGenre: template.subGenre || (genre === 'Custom' ? 'Alternative' : 'Salsa Romántica'),
      mood: template.mood || 'Romantic',
      styleDescription: '',
      bpm: template.bpm || 95,
      key: template.key || 'Cm',
      createdAt: Date.now(),
      generatedTitles: [],
      structure: [
        { id: '1', type: 'Intro', description: 'Instrumental build up', duration: 4 },
        { id: '2', type: 'Verse', description: 'Story begins', duration: 8 },
        { id: '3', type: 'Chorus', description: 'Main hook', duration: 8 },
        { id: '4', type: 'Verse', description: 'Story develops', duration: 8 },
        { id: '5', type: 'Chorus', description: 'Main hook', duration: 8 },
        { id: '6', type: 'Bridge', description: 'Emotional peak', duration: 6 },
        { id: '7', type: 'Chorus', description: 'Final powerful hook', duration: 8 },
        { id: '8', type: 'Outro', description: 'Fade out', duration: 4 }
      ],
      lyrics: '',
      excludedThemes: '',
      sunoPrompt: '',
      instruments: defaultInstruments,
      vocalType: 'Male & Female Duet',
      djName: ''
    };
    setProjects([newProject, ...projects]);
    setCurrentProjectId(newProject.id);
    setView('STUDIO');
  };

  const updateProject = (id: string, updates: Partial<Project>) => {
    setProjects(prev => prev.map(p => p.id === id ? { ...p, ...updates } : p));
  };

  const deleteProject = (id: string) => {
    if (confirm('정말로 이 프로젝트를 삭제하시겠습니까?')) {
      setProjects(prev => prev.filter(p => p.id !== id));
      if (currentProjectId === id) {
        setCurrentProjectId(null);
        setView('DASHBOARD');
      }
    }
  };

  const currentProject = projects.find(p => p.id === currentProjectId);

  return (
    <div style={{ 
      fontFamily: "'Inter', system-ui, sans-serif", 
      backgroundColor: '#111827', 
      color: '#f3f4f6', 
      minHeight: '100vh', 
      display: 'flex',
      flexDirection: 'column'
    }}>
      {/* Header */}
      <header style={{ 
        height: '60px', 
        borderBottom: '1px solid #374151', 
        display: 'flex', 
        alignItems: 'center', 
        padding: '0 20px',
        backgroundColor: '#1f2937',
        justifyContent: 'space-between'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }} onClick={() => setView('DASHBOARD')}>
          <div style={{ fontSize: '24px' }}>🎹</div>
          <h1 style={{ fontSize: '18px', fontWeight: 'bold', margin: 0 }}>Suno Studio Pro</h1>
        </div>
        {currentProject && view === 'STUDIO' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
            <div style={{ fontSize: '14px', color: '#9ca3af' }}>
              {currentProject.title} <span style={{ margin: '0 10px' }}>/</span> {currentProject.genre === 'Custom' ? currentProject.subGenre : currentProject.genre}
            </div>
            {lastSaved && (
               <div style={{ fontSize: '12px', color: '#6b7280', display:'flex', alignItems:'center', gap:'4px' }}>
                  <span className="material-symbols-outlined" style={{ fontSize: '14px' }}>cloud_done</span>
                  Saved {new Date(lastSaved).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
               </div>
            )}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main style={{ flex: 1, overflow: 'hidden', display: 'flex' }}>
        {view === 'DASHBOARD' && (
          <Dashboard 
            projects={projects} 
            onCreate={createProject} 
            onOpen={(id) => { setCurrentProjectId(id); setView('STUDIO'); }}
            onDelete={deleteProject}
          />
        )}
        {view === 'STUDIO' && currentProject && (
          <Studio 
            project={currentProject} 
            onUpdate={(updates) => updateProject(currentProject.id, updates)}
            onBack={() => setView('DASHBOARD')}
          />
        )}
      </main>
    </div>
  );
};

// --- Dashboard Component ---
const Dashboard = ({ projects, onCreate, onOpen, onDelete }: any) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newProjectForm, setNewProjectForm] = useState({ genre: 'Salsa', subGenre: 'Salsa Romántica', mood: 'Romantic', title: '' });

  const handleCreate = () => {
    onCreate(newProjectForm);
    setIsModalOpen(false);
    // Reset form defaults
    setNewProjectForm({ genre: 'Salsa', subGenre: 'Salsa Romántica', mood: 'Romantic', title: '' });
  };

  const handleGenreChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selected = e.target.value;
    if (selected === 'Custom') {
      setNewProjectForm({ ...newProjectForm, genre: selected, subGenre: '' });
    } else {
      const genreObj = GENRES.find(g => g.label === selected);
      setNewProjectForm({ 
        ...newProjectForm, 
        genre: selected, 
        subGenre: genreObj ? genreObj.subgenres[0] : '' 
      });
    }
  };

  return (
    <div style={{ padding: '40px', width: '100%', overflowY: 'auto' }}>
      <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '40px' }}>
          <div>
            <h2 style={{ fontSize: '32px', fontWeight: 'bold', marginBottom: '10px', color: '#f3f4f6' }}>Projects</h2>
            <p style={{ color: '#9ca3af', margin: 0 }}>Manage your music productions and ideas</p>
          </div>
          <button 
            onClick={() => setIsModalOpen(true)}
            style={{ 
              backgroundColor: '#e11d48', color: 'white', border: 'none', padding: '12px 24px', 
              borderRadius: '12px', fontSize: '15px', fontWeight: '600', cursor: 'pointer',
              display: 'flex', alignItems: 'center', gap: '8px',
              boxShadow: '0 4px 6px -1px rgba(225, 29, 72, 0.2)'
            }}
          >
            <span className="material-symbols-outlined">add</span>
            New Project
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '24px' }}>
          
          {/* Create New Card */}
          <div 
             onClick={() => setIsModalOpen(true)}
             style={{
                 backgroundColor: 'rgba(31, 41, 55, 0.4)',
                 borderRadius: '16px',
                 border: '2px dashed #4b5563',
                 display: 'flex',
                 flexDirection: 'column',
                 alignItems: 'center',
                 justifyContent: 'center',
                 cursor: 'pointer',
                 minHeight: '320px',
                 transition: 'all 0.2s',
             }}
             onMouseEnter={(e) => {
                 e.currentTarget.style.borderColor = '#e11d48';
                 e.currentTarget.style.backgroundColor = 'rgba(31, 41, 55, 0.6)';
                 e.currentTarget.style.transform = 'translateY(-4px)';
             }}
             onMouseLeave={(e) => {
                 e.currentTarget.style.borderColor = '#4b5563';
                 e.currentTarget.style.backgroundColor = 'rgba(31, 41, 55, 0.4)';
                 e.currentTarget.style.transform = 'translateY(0)';
             }}
          >
             <div style={{ width: '64px', height: '64px', borderRadius: '50%', backgroundColor: '#374151', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '16px', color: '#e11d48' }}>
                <span className="material-symbols-outlined" style={{ fontSize: '32px' }}>add</span>
             </div>
             <span style={{ fontSize: '16px', fontWeight: 'bold', color: '#9ca3af' }}>Create New Project</span>
          </div>

          {projects.map((p: Project) => (
            <div 
                key={p.id} 
                onClick={() => onOpen(p.id)}
                style={{ 
                    backgroundColor: '#1f2937', 
                    borderRadius: '16px', 
                    border: '1px solid #374151', 
                    display: 'flex', 
                    flexDirection: 'column',
                    transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)', 
                    position: 'relative',
                    overflow: 'hidden',
                    cursor: 'pointer',
                    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'
                }}
                onMouseEnter={(e) => {
                    e.currentTarget.style.transform = 'translateY(-5px)';
                    e.currentTarget.style.boxShadow = '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)';
                    e.currentTarget.style.borderColor = '#6366f1';
                }}
                onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'translateY(0)';
                    e.currentTarget.style.boxShadow = '0 4px 6px -1px rgba(0, 0, 0, 0.1)';
                    e.currentTarget.style.borderColor = '#374151';
                }}
            >
                {/* Cover Image Section */}
                <div style={{ height: '180px', width: '100%', position: 'relative', backgroundColor: '#111827' }}>
                    {p.coverImage ? (
                        <img src={p.coverImage} alt="cover" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(135deg, #1f2937 0%, #111827 100%)' }}>
                            <span style={{ fontSize: '48px', opacity: 0.2 }}>🎵</span>
                        </div>
                    )}
                    
                    {/* Overlay Badges */}
                    <div style={{ position: 'absolute', top: '12px', left: '12px', display: 'flex', gap: '8px' }}>
                        <span style={{ 
                            fontSize: '11px', padding: '4px 8px', borderRadius: '6px', 
                            backgroundColor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', 
                            color: 'white', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.5px'
                        }}>
                            {p.genre}
                        </span>
                    </div>
                     <div style={{ position: 'absolute', top: '12px', right: '12px' }}>
                         <button 
                            onClick={(e) => { e.stopPropagation(); onDelete(p.id); }}
                            style={{ 
                                background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', border: 'none', 
                                color: '#fff', cursor: 'pointer', width: '28px', height: '28px', borderRadius: '50%',
                                display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'background 0.2s'
                            }}
                            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#ef4444'}
                            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'rgba(0,0,0,0.6)'}
                            title="Delete"
                         >
                            <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>close</span>
                         </button>
                    </div>
                </div>

                {/* Info Section */}
                <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', flex: 1 }}>
                    <h3 style={{ 
                        fontSize: '18px', fontWeight: 'bold', margin: '0 0 12px 0', 
                        color: 'white', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' 
                    }}>
                        {p.title || 'Untitled Project'}
                    </h3>
                    
                    <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', flexWrap: 'wrap' }}>
                        <span style={{ 
                            fontSize: '11px', padding: '4px 10px', borderRadius: '12px', 
                            backgroundColor: '#374151', color: '#9ca3af', fontWeight: '500'
                        }}>
                             {p.genre === 'Custom' ? p.subGenre : p.subGenre || p.genre}
                        </span>
                        <span style={{ 
                            fontSize: '11px', padding: '4px 10px', borderRadius: '12px', 
                            backgroundColor: '#374151', color: '#9ca3af', fontWeight: '500'
                        }}>
                            {p.bpm} BPM
                        </span>
                    </div>

                    <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #374151', paddingTop: '15px' }}>
                        <span style={{ fontSize: '12px', color: '#6b7280' }}>
                             {new Date(p.createdAt).toLocaleDateString()}
                        </span>
                        <span style={{ fontSize: '13px', color: '#818cf8', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '4px' }}>
                            Open Studio <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>arrow_forward</span>
                        </span>
                    </div>
                </div>
            </div>
          ))}
        </div>
      </div>

      {isModalOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(5px)' }}>
          <div style={{ backgroundColor: '#1f2937', padding: '30px', borderRadius: '16px', width: '500px', border: '1px solid #374151', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)' }}>
            <h3 style={{ marginTop: 0, fontSize: '24px', color: 'white' }}>Start New Project</h3>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '15px', margin: '20px 0' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', color: '#d1d5db' }}>Project Name</label>
                <input 
                  autoFocus
                  type="text" 
                  value={newProjectForm.title}
                  onChange={e => setNewProjectForm({...newProjectForm, title: e.target.value})}
                  placeholder="e.g. Summer Night Dreams"
                  style={{ width: '100%', padding: '12px', backgroundColor: '#111827', border: '1px solid #374151', color: 'white', borderRadius: '8px', fontSize: '15px' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', color: '#d1d5db' }}>Genre</label>
                  <select 
                     value={newProjectForm.genre}
                     onChange={handleGenreChange}
                     style={{ width: '100%', padding: '12px', backgroundColor: '#111827', border: '1px solid #374151', color: 'white', borderRadius: '8px', fontSize: '15px' }}
                  >
                    {GENRES.map(g => <option key={g.label} value={g.label}>{g.label}</option>)}
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', color: '#d1d5db' }}>
                    {newProjectForm.genre === 'Custom' ? 'Custom Genre Name' : 'Sub-Genre'}
                  </label>
                  {newProjectForm.genre === 'Custom' ? (
                     <input 
                        type="text"
                        value={newProjectForm.subGenre}
                        onChange={e => setNewProjectForm({...newProjectForm, subGenre: e.target.value})}
                        placeholder="e.g. Jazz, Lo-fi, Rock"
                        style={{ width: '100%', padding: '12px', backgroundColor: '#111827', border: '1px solid #374151', color: 'white', borderRadius: '8px', fontSize: '15px' }}
                     />
                  ) : (
                    <select 
                        value={newProjectForm.subGenre}
                        onChange={e => setNewProjectForm({...newProjectForm, subGenre: e.target.value})}
                        style={{ width: '100%', padding: '12px', backgroundColor: '#111827', border: '1px solid #374151', color: 'white', borderRadius: '8px', fontSize: '15px' }}
                    >
                        {GENRES.find(g => g.label === newProjectForm.genre)?.subgenres.map(s => (
                        <option key={s} value={s}>{s}</option>
                        ))}
                    </select>
                  )}
                </div>
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', color: '#d1d5db' }}>Mood</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {MOODS.map(m => (
                    <button
                      key={m}
                      onClick={() => setNewProjectForm({...newProjectForm, mood: m})}
                      style={{ 
                        padding: '8px 14px', borderRadius: '20px', border: 'none', cursor: 'pointer', fontSize: '13px',
                        backgroundColor: newProjectForm.mood === m ? '#e11d48' : '#374151',
                        color: 'white', transition: 'background 0.2s'
                      }}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '30px' }}>
              <button onClick={() => setIsModalOpen(false)} style={{ padding: '10px 20px', background: 'transparent', border: 'none', color: '#9ca3af', cursor: 'pointer', fontSize: '14px' }}>Cancel</button>
              <button onClick={handleCreate} style={{ padding: '10px 24px', backgroundColor: '#e11d48', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer', fontSize: '14px' }}>Create Project</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// --- Studio Component ---
const Studio = ({ project, onUpdate, onBack }: { project: Project, onUpdate: (u: Partial<Project>) => void, onBack: () => void }) => {
  const [activeTab, setActiveTab] = useState<StudioTab>('CONCEPT');

  const renderContent = () => {
    switch(activeTab) {
      case 'CONCEPT': return <ConceptTab project={project} onUpdate={onUpdate} />;
      case 'STRUCTURE': return <StructureTab project={project} onUpdate={onUpdate} />;
      case 'LYRICS': return <LyricsTab project={project} onUpdate={onUpdate} />;
      case 'SOUND': return <SoundTab project={project} onUpdate={onUpdate} />;
      case 'ART': return <ArtTab project={project} onUpdate={onUpdate} />;
      case 'EXPORT': return <ExportTab project={project} />;
      default: return <div>Unknown Tab</div>;
    }
  };

  return (
    <div style={{ display: 'flex', width: '100%', height: '100%' }}>
      {/* Sidebar Nav */}
      <nav style={{ width: '80px', backgroundColor: '#111827', borderRight: '1px solid #374151', display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: '20px', gap: '20px' }}>
        <NavButton active={activeTab === 'CONCEPT'} onClick={() => setActiveTab('CONCEPT')} icon="lightbulb" label="기획" />
        <NavButton active={activeTab === 'STRUCTURE'} onClick={() => setActiveTab('STRUCTURE')} icon="view_timeline" label="구조" />
        <NavButton active={activeTab === 'LYRICS'} onClick={() => setActiveTab('LYRICS')} icon="lyrics" label="가사" />
        <NavButton active={activeTab === 'SOUND'} onClick={() => setActiveTab('SOUND')} icon="piano" label="사운드" />
        <NavButton active={activeTab === 'ART'} onClick={() => setActiveTab('ART')} icon="image" label="아트" />
        <NavButton active={activeTab === 'EXPORT'} onClick={() => setActiveTab('EXPORT')} icon="publish" label="배포" />
      </nav>
      
      {/* Content Area */}
      <div style={{ flex: 1, overflowY: 'auto', backgroundColor: '#1f2937', padding: '30px' }}>
        {renderContent()}
      </div>
    </div>
  );
};

const NavButton = ({ active, onClick, icon, label }: any) => (
  <button 
    onClick={onClick}
    style={{ 
      background: 'none', border: 'none', color: active ? '#e11d48' : '#6b7280', 
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '5px',
      cursor: 'pointer', width: '100%', padding: '10px 0'
    }}
  >
    <span className="material-symbols-outlined" style={{ fontSize: '24px' }}>{icon}</span>
    <span style={{ fontSize: '11px', fontWeight: active ? 'bold' : 'normal' }}>{label}</span>
  </button>
);

// --- TAB: Concept ---
const ConceptTab = ({ project, onUpdate }: any) => {
  const [loading, setLoading] = useState(false);

  const generateTitles = async () => {
    setLoading(true);
    try {
        const prompt = `Generate 10 catchy, creative song titles for a ${project.genre} (${project.subGenre}) song.
        Mood: ${project.mood}.
        Style Description: ${project.styleDescription || 'Not specified'}.
        Topic: ${project.concept || 'Love and Dance'}.
        
        Strict Requirements:
        - Titles must be in English.
        - Provide a Korean translation for each title in parentheses or next to it.
        - Format: "English Title (Korean Title)"
        - Return only the titles, one per line. Do not number them.
        `;
        
        const response = await genAI.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt
        });
        const titles = response.text?.split('\n').filter(t => t.trim().length > 0) || [];
        onUpdate({ generatedTitles: titles });
    } catch (e) {
        alert('Error generating titles');
    }
    setLoading(false);
  };

  const handleTitleSelect = (fullTitle: string) => {
      const match = fullTitle.match(/^([^(]+)/);
      const englishTitle = match ? match[1].trim() : fullTitle;
      onUpdate({ title: englishTitle });
  };

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto' }}>
      <h2 style={{ borderBottom: '1px solid #374151', paddingBottom: '15px', marginBottom: '20px' }}>🎵 프로젝트 기획 (Concept)</h2>
      
      <div style={{ marginBottom: '30px' }}>
        <label style={{ display: 'block', marginBottom: '10px', color: '#d1d5db' }}>곡의 주제 및 아이디어 (Topic)</label>
        <textarea 
          value={project.concept || ''}
          onChange={e => onUpdate({ concept: e.target.value })}
          placeholder="예: 해변가 파티에서 만난 첫사랑, 뜨거운 살사 댄스..."
          style={{ width: '100%', height: '80px', padding: '15px', borderRadius: '8px', backgroundColor: '#111827', border: '1px solid #374151', color: 'white', resize: 'none' }}
        />
      </div>

      <div style={{ marginBottom: '30px' }}>
        <label style={{ display: 'block', marginBottom: '10px', color: '#e11d48', fontWeight: 'bold' }}>스타일 (Style) - 가사 및 프롬프트 반영</label>
        <textarea 
          value={project.styleDescription || ''}
          onChange={e => onUpdate({ styleDescription: e.target.value })}
          placeholder="예: 1990년대 스타일의 올드스쿨 느낌, 슬프지만 춤추기 좋은, 여성 보컬의 애절함..."
          style={{ width: '100%', height: '80px', padding: '15px', borderRadius: '8px', backgroundColor: '#111827', border: '1px solid #e11d48', color: 'white', resize: 'none' }}
        />
        <p style={{ fontSize: '12px', color: '#9ca3af', marginTop: '5px' }}>
          * 이 스타일 설명은 가사 생성과 Suno 프롬프트 작성 시 AI에게 전달됩니다. 구체적으로 적을수록 좋습니다.
        </p>
      </div>

      <div style={{ marginBottom: '30px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
          <label style={{ color: '#d1d5db' }}>AI 제목 추천 (English + Korean)</label>
          <button 
             onClick={generateTitles}
             disabled={loading}
             style={{ padding: '6px 12px', borderRadius: '6px', backgroundColor: '#374151', color: 'white', border: 'none', cursor: 'pointer' }}
          >
            {loading ? '생성 중...' : '제목 아이디어 생성 ⚡'}
          </button>
        </div>
        
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          {project.generatedTitles.length > 0 ? project.generatedTitles.map((t: string, i: number) => (
             <div 
                key={i} 
                onClick={() => handleTitleSelect(t.replace(/^\d+\.\s*/, '').replace(/"/g, ''))}
                style={{ 
                    padding: '12px', backgroundColor: '#111827', borderRadius: '6px', cursor: 'pointer', 
                    border: '1px solid #374151',
                    transition: 'background 0.2s',
                    fontSize: '14px'
                }}
             >
                {t.replace(/^\d+\.\s*/, '').replace(/"/g, '')}
             </div>
          )) : <div style={{ color: '#6b7280', gridColumn: '1/-1', textAlign: 'center', padding: '20px' }}>아직 생성된 제목이 없습니다.</div>}
        </div>
      </div>
      
      <div>
         <label style={{ display: 'block', marginBottom: '10px', color: '#d1d5db' }}>현재 제목 (Title)</label>
         <input 
            type="text" 
            value={project.title}
            onChange={e => onUpdate({ title: e.target.value })}
            style={{ width: '100%', padding: '15px', borderRadius: '8px', backgroundColor: '#111827', border: '1px solid #374151', color: 'white', fontSize: '18px', fontWeight: 'bold' }}
         />
      </div>
    </div>
  );
};

// --- TAB: Structure ---
const STRUCTURE_TEMPLATES = {
  'Custom': [],
  'Standard Pop (3:00)': [
    { type: 'Intro', description: 'Instrumental build up', duration: 4 },
    { type: 'Verse', description: 'Story begins', duration: 8 },
    { type: 'Chorus', description: 'Main hook', duration: 8 },
    { type: 'Verse', description: 'Story develops', duration: 8 },
    { type: 'Chorus', description: 'Main hook', duration: 8 },
    { type: 'Bridge', description: 'Emotional peak', duration: 6 },
    { type: 'Chorus', description: 'Final powerful hook', duration: 8 },
    { type: 'Outro', description: 'Fade out', duration: 4 }
  ],
  'Hip-Hop / Rap (2:30)': [
    { type: 'Intro', description: 'Beat start', duration: 4 },
    { type: 'Chorus', description: 'Main Hook', duration: 8 },
    { type: 'Verse', description: 'Verse 1 (16 bars)', duration: 16 },
    { type: 'Chorus', description: 'Hook', duration: 8 },
    { type: 'Verse', description: 'Verse 2 (16 bars)', duration: 16 },
    { type: 'Chorus', description: 'Hook', duration: 8 },
    { type: 'Outro', description: 'Fade out', duration: 4 }
  ],
  'Viral Short (TikTok)': [
     { type: 'Chorus', description: 'Hook immediately', duration: 8 },
     { type: 'Verse', description: 'Quick context', duration: 8 },
     { type: 'Chorus', description: 'Hook repetition', duration: 8 }
  ],
  'Extended Club Mix': [
     { type: 'Intro', description: 'DJ Intro (Percussion)', duration: 8 },
     { type: 'Verse', description: 'Minimal vocals', duration: 8 },
     { type: 'Drop', description: 'Main Drop', duration: 8 },
     { type: 'Bridge', description: 'Breakdown', duration: 8 },
     { type: 'Drop', description: 'Second Drop', duration: 8 },
     { type: 'Outro', description: 'DJ Outro', duration: 8 }
  ],
  'Salsa On2 (Classic)': [
     { type: 'Intro', description: 'Percussion & Brass buildup', duration: 8 },
     { type: 'Verse', description: 'Cuerpo (Storytelling)', duration: 16 },
     { type: 'Chorus', description: 'Coro (Main Hook)', duration: 8 },
     { type: 'Verse', description: 'Cuerpo (Development)', duration: 16 },
     { type: 'Chorus', description: 'Coro (Main Hook)', duration: 8 },
     { type: 'Bridge', description: 'Montuno (Call & Response)', duration: 16 },
     { type: 'Instrumental', description: 'Mambo (Horn Section)', duration: 8 },
     { type: 'Chorus', description: 'Coro Final', duration: 8 },
     { type: 'Outro', description: 'Moña & Fade out', duration: 8 }
  ],
  'Sensual Bachata (Modern)': [
     { type: 'Intro', description: 'Requinto melodic solo', duration: 8 },
     { type: 'Verse', description: 'Soft vocals, romantic', duration: 16 },
     { type: 'Chorus', description: 'Catchy Hook', duration: 8 },
     { type: 'Verse', description: 'Building tension', duration: 16 },
     { type: 'Chorus', description: 'Catchy Hook', duration: 8 },
     { type: 'Instrumental', description: 'Mambo (Guitar Solo)', duration: 8 },
     { type: 'Drop', description: 'Bass & Percussion Break', duration: 4 },
     { type: 'Chorus', description: 'Final Hook', duration: 8 },
     { type: 'Outro', description: 'Guitar fade out', duration: 4 }
  ]
};

const StructureTab = ({ project, onUpdate }: any) => {
  const [selectedTemplate, setSelectedTemplate] = useState('Custom');

  const moveBlock = (index: number, direction: -1 | 1) => {
     const newStructure = [...project.structure];
     if (index + direction < 0 || index + direction >= newStructure.length) return;
     const temp = newStructure[index];
     newStructure[index] = newStructure[index + direction];
     newStructure[index + direction] = temp;
     onUpdate({ structure: newStructure });
  };

  const addBlock = (type: string) => {
     const newBlock = { 
         id: Date.now().toString(), 
         type, 
         description: BLOCK_SAMPLES[type]?.[0] || '...',
         duration: type === 'Intro' || type === 'Outro' ? 4 : 8 
     };
     onUpdate({ structure: [...project.structure, newBlock] });
  };

  const removeBlock = (index: number) => {
      const newStructure = [...project.structure];
      newStructure.splice(index, 1);
      onUpdate({ structure: newStructure });
  };

  const updateBlockDescription = (index: number, desc: string) => {
      const newStructure = [...project.structure];
      newStructure[index].description = desc;
      onUpdate({ structure: newStructure });
  };

  const applyTemplate = (templateName: string) => {
    setSelectedTemplate(templateName);
    if (templateName === 'Custom') return;

    // @ts-ignore
    const template = STRUCTURE_TEMPLATES[templateName];
    if (template) {
        const newStructure = template.map((block: any, idx: number) => ({
            ...block,
            id: Date.now().toString() + idx
        }));
        onUpdate({ structure: newStructure });
    }
  };

  return (
    <div style={{ maxWidth: '1000px', margin: '0 auto' }}>
        <h2 style={{ borderBottom: '1px solid #374151', paddingBottom: '15px', marginBottom: '20px' }}>🎹 곡 구조 설계 (Structure Editor)</h2>
        
        <div style={{ marginBottom: '25px', display: 'flex', alignItems: 'center', gap: '15px' }}>
            <span style={{ color: '#d1d5db', fontSize: '14px' }}>구조 템플릿 불러오기:</span>
            <select 
                value={selectedTemplate} 
                onChange={(e) => applyTemplate(e.target.value)}
                style={{ padding: '8px 12px', borderRadius: '8px', backgroundColor: '#111827', color: 'white', border: '1px solid #4b5563' }}
            >
                {Object.keys(STRUCTURE_TEMPLATES).map(t => (
                    <option key={t} value={t}>{t}</option>
                ))}
            </select>
            <span style={{ fontSize: '12px', color: '#9ca3af' }}>* 선택 시 현재 구조가 변경됩니다.</span>
        </div>

        <div style={{ display: 'flex', gap: '10px', marginBottom: '30px', flexWrap: 'wrap' }}>
            {['Intro', 'Verse', 'Chorus', 'Bridge', 'Drop', 'Instrumental', 'Outro'].map(type => (
                <button 
                    key={type} 
                    onClick={() => addBlock(type)}
                    style={{ padding: '8px 16px', backgroundColor: '#374151', border: 'none', borderRadius: '20px', color: 'white', cursor: 'pointer', fontWeight: 'bold' }}
                >
                    + {type}
                </button>
            ))}
        </div>

        <div style={{ display: 'flex', gap: '4px', overflowX: 'auto', paddingBottom: '20px', alignItems: 'flex-start' }}>
            {project.structure.map((block: SongBlock, i: number) => (
                <div key={block.id} style={{ 
                    minWidth: '220px', 
                    flex: block.duration,
                    backgroundColor: block.type === 'Chorus' ? '#e11d48' : block.type === 'Verse' ? '#2563eb' : '#4b5563',
                    borderRadius: '8px', padding: '15px', position: 'relative',
                    transition: 'all 0.2s',
                    flexShrink: 0
                }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                        <span style={{ fontWeight: 'bold' }}>{block.type}</span>
                        <button onClick={() => removeBlock(i)} style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.7)', cursor: 'pointer' }}>×</button>
                    </div>
                    
                    {/* Sample Selection */}
                    <select 
                       value={block.description} 
                       onChange={(e) => updateBlockDescription(i, e.target.value)}
                       style={{ width: '100%', marginBottom: '5px', backgroundColor: 'rgba(0,0,0,0.3)', border: 'none', color: 'white', fontSize: '12px', padding: '4px', borderRadius: '4px' }}
                    >
                        <option value={block.description}>{block.description} (Custom)</option>
                        {BLOCK_SAMPLES[block.type]?.map((sample, idx) => (
                            <option key={idx} value={sample}>{sample}</option>
                        ))}
                    </select>

                    <input 
                        type="text" 
                        value={block.description}
                        onChange={(e) => updateBlockDescription(i, e.target.value)}
                        placeholder="직접 입력..."
                        style={{ width: '100%', background: 'rgba(255,255,255,0.1)', border: 'none', color: 'white', fontSize: '12px', padding: '4px', borderRadius: '4px' }}
                    />
                    <div style={{ display: 'flex', justifyContent: 'center', marginTop: '10px', gap: '5px' }}>
                         <button onClick={() => moveBlock(i, -1)} style={{ fontSize: '10px', background: 'rgba(0,0,0,0.3)', border: 'none', color: 'white', borderRadius: '4px', cursor: 'pointer' }}>◀</button>
                         <button onClick={() => moveBlock(i, 1)} style={{ fontSize: '10px', background: 'rgba(0,0,0,0.3)', border: 'none', color: 'white', borderRadius: '4px', cursor: 'pointer' }}>▶</button>
                    </div>
                </div>
            ))}
        </div>

        {/* TIP Section */}
        <div style={{ marginTop: '30px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
             <div style={{ padding: '20px', backgroundColor: '#111827', borderRadius: '8px', border: '1px solid #374151' }}>
                <h3 style={{ fontSize: '16px', margin: '0 0 10px 0', color: '#fbbf24' }}>💡 구조 설계 팁 (Structure Tips)</h3>
                <ul style={{ fontSize: '13px', color: '#d1d5db', paddingLeft: '20px', lineHeight: '1.6' }}>
                    <li><strong>3분 이상 곡 만들기:</strong> [Intro] - [Verse] - [Chorus] - [Verse] - [Chorus] - [Bridge] - [Chorus] - [Outro] 구조를 추천합니다.</li>
                    <li><strong>빌드업:</strong> Chorus 전에 Bridge를 배치하면 감정을 고조시킬 수 있습니다.</li>
                    <li><strong>라틴 음악:</strong> Salsa나 Bachata는 긴 Instrumental Intro나 Percussion Break가 특징입니다.</li>
                </ul>
             </div>

            <div style={{ padding: '20px', backgroundColor: '#111827', borderRadius: '8px', border: '1px solid #374151' }}>
                <h3 style={{ fontSize: '16px', margin: '0 0 10px 0' }}>🎧 DJ Intro/Outro 설정</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px' }}>
                        <input type="checkbox" checked={project.structure[0]?.type === 'Intro' && project.structure[0]?.description.includes('DJ')} 
                               onChange={(e) => {
                                   if (e.target.checked) {
                                       if (project.structure[0].type !== 'Intro') {
                                           const newStructure = [{ id: Date.now().toString(), type: 'Intro', description: 'DJ Friendly Intro (Percussion only)', duration: 4 }, ...project.structure];
                                           onUpdate({ structure: newStructure });
                                       } else {
                                            const newStructure = [...project.structure];
                                            newStructure[0].description = 'DJ Friendly Intro (Percussion only)';
                                            onUpdate({ structure: newStructure });
                                       }
                                   }
                               }}
                        /> 
                        DJ Friendly Intro (Percussion Only)
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px' }}>
                        <input type="checkbox" checked={project.structure[project.structure.length-1]?.type === 'Outro' && project.structure[project.structure.length-1]?.description.includes('DJ')} 
                                onChange={(e) => {
                                   if (e.target.checked) {
                                       // Logic to ensure outro exists
                                       const last = project.structure[project.structure.length-1];
                                       if (last.type !== 'Outro') {
                                            const newStructure = [...project.structure, { id: Date.now().toString(), type: 'Outro', description: 'DJ Friendly Outro (Beat loop)', duration: 4 }];
                                            onUpdate({ structure: newStructure });
                                       } else {
                                            const newStructure = [...project.structure];
                                            newStructure[newStructure.length-1].description = 'DJ Friendly Outro (Beat loop)';
                                            onUpdate({ structure: newStructure });
                                       }
                                   }
                               }}
                        /> 
                        DJ Friendly Outro (Mixable Loop)
                    </label>
                    
                    <div style={{ marginTop: '10px', padding: '10px', backgroundColor: '#1f2937', borderRadius: '6px' }}>
                        <label style={{ display: 'block', fontSize: '12px', color: '#9ca3af', marginBottom: '5px' }}>DJ Name (가사에 포함)</label>
                        <input 
                            type="text" 
                            value={project.djName || ''}
                            onChange={(e) => onUpdate({ djName: e.target.value })}
                            placeholder="예: DJ Loco (입력시 Outro에 반영)"
                            style={{ width: '100%', padding: '8px', backgroundColor: '#374151', border: 'none', color: 'white', borderRadius: '4px', fontSize: '13px' }}
                        />
                        <p style={{ fontSize: '11px', color: '#6b7280', margin: '4px 0 0 0' }}>* 이름을 입력하면 가사 생성 시 Outro 부분에 "DJ [Name] in the mix" 등이 추가됩니다.</p>
                    </div>
                </div>
            </div>
        </div>
    </div>
  );
};

// --- TAB: Lyrics ---
const LyricsTab = ({ project, onUpdate }: any) => {
  const [loading, setLoading] = useState(false);
  const [language, setLanguage] = useState('Korean & English Mix');
  const [lyricLength, setLyricLength] = useState('Standard (~3:00)');

  const generateLyrics = async () => {
    setLoading(true);
    try {
        const structureText = project.structure.map((s: SongBlock) => `[${s.type}]: ${s.description}`).join('\n');
        
        const prompt = `
          Write lyrics for a ${project.genre} song titled "${project.title}".
          Mood: ${project.mood}.
          Style Description: ${project.styleDescription || 'Standard style'}.
          BPM: ${project.bpm || 95}
          Language Preference: ${language}.
          Target Duration: ${lyricLength}.
          Structure:
          ${structureText}

          Negative Constraints (DO NOT INCLUDE): ${project.excludedThemes || 'None'}.
          
          Instructions:
          - Reflect the "Style Description" in the choice of words and emotional tone.
          - Target Duration is ${lyricLength}. Adjust the number of lines and stanza length accordingly.
          - If 'Short', keep verses concise. If 'Long' or 'Epic', expand verses and add more depth.
          - Output format: Include the structure tags (e.g., [Verse 1]) before the lyrics.
          - Rhythmic flow is VERY IMPORTANT for dancing.
          ${project.djName ? `- IMPORTANT: Include a shoutout to "${project.djName}" in the Intro or Outro (e.g., "DJ ${project.djName} on the mix").` : ''}
        `;

        const response = await genAI.models.generateContent({
            model: 'gemini-3-pro-preview',
            contents: prompt,
            config: { thinkingConfig: { thinkingBudget: 2048 } } 
        });
        
        onUpdate({ lyrics: response.text });
    } catch (e) {
        alert('Failed to generate lyrics');
    }
    setLoading(false);
  };

  const copyToClipboard = () => {
    if (!project.lyrics) return;
    navigator.clipboard.writeText(project.lyrics);
    alert('Lyrics Copied!');
  };

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', display: 'flex', gap: '30px', height: '100%' }}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <h2 style={{ borderBottom: '1px solid #374151', paddingBottom: '15px', marginBottom: '20px' }}>🎤 가사 작업 (Lyrics)</h2>
        
        <div style={{ backgroundColor: '#111827', padding: '15px', borderRadius: '8px', border: '1px solid #374151', marginBottom: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '20px' }}>
                <div>
                    <p style={{ margin: '0 0 5px 0', fontSize: '13px', color: '#9ca3af' }}>현재 적용된 스타일:</p>
                    <p style={{ margin: 0, fontWeight: 'bold', color: '#e11d48' }}>
                        {project.styleDescription || '설정된 스타일 없음'}
                    </p>
                </div>
                <div style={{ display: 'flex', gap: '15px', flexWrap: 'wrap' }}>
                    <div>
                        <p style={{ margin: '0 0 5px 0', fontSize: '13px', color: '#9ca3af' }}>생성 언어 설정:</p>
                        <select 
                            value={language} 
                            onChange={e => setLanguage(e.target.value)}
                            style={{ padding: '6px', backgroundColor: '#374151', color: 'white', border: 'none', borderRadius: '4px', fontSize: '13px' }}
                        >
                            <option>Korean & English Mix</option>
                            <option>Korean Only</option>
                            <option>English Only</option>
                            <option>Spanish & English (Latin)</option>
                        </select>
                    </div>
                    <div>
                         <p style={{ margin: '0 0 5px 0', fontSize: '13px', color: '#9ca3af' }}>가사 길이 (Duration):</p>
                         <select 
                            value={lyricLength} 
                            onChange={e => setLyricLength(e.target.value)}
                            style={{ padding: '6px', backgroundColor: '#374151', color: 'white', border: 'none', borderRadius: '4px', fontSize: '13px' }}
                        >
                            <option value="Short (~2:00)">Short (~2:00)</option>
                            <option value="Standard (~3:00)">Standard (~3:00)</option>
                            <option value="Long (~4:00)">Long (~4:00)</option>
                            <option value="Epic (~5:00+)">Epic (~5:00+)</option>
                         </select>
                    </div>
                </div>
            </div>

            {/* Excluded Themes Input */}
            <div style={{ marginTop: '15px', borderTop: '1px solid #374151', paddingTop: '15px' }}>
                <label style={{ display: 'block', marginBottom: '5px', fontSize: '13px', color: '#9ca3af' }}>제외할 키워드/테마 (Excluded Prompt):</label>
                <input 
                    type="text" 
                    value={project.excludedThemes || ''}
                    onChange={e => onUpdate({ excludedThemes: e.target.value })}
                    placeholder="가사에 포함하지 않을 단어나 주제를 입력하세요 (예: 이별, 술, 욕설, 특정 단어)"
                    style={{ width: '100%', padding: '10px', backgroundColor: '#374151', border: 'none', borderRadius: '4px', color: 'white', fontSize: '13px' }}
                />
            </div>

            {/* Display BPM info */}
            <div style={{ marginTop: '10px', paddingTop: '10px', fontSize: '13px', color: '#9ca3af' }}>
                <span>BPM: {project.bpm} ({project.bpm >= 105 ? 'Fast' : 'Slow'})</span>
                <span style={{ margin: '0 10px' }}>→</span>
                <span style={{ color: '#fbbf24' }}>AI가 설정된 길이에 맞춰 가사 줄 수를 조절합니다.</span>
            </div>
        </div>

        <div style={{ marginBottom: '20px', display: 'flex', gap: '10px' }}>
            <button 
                onClick={generateLyrics}
                disabled={loading}
                style={{ 
                    flex: 1, padding: '12px', backgroundColor: loading ? '#4b5563' : '#e11d48', 
                    color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: loading ? 'wait' : 'pointer' 
                }}
            >
                {loading ? '작사 중 (AI Thinking)...' : 'AI 가사 생성하기 (Generate)'}
            </button>
            <button
                 onClick={copyToClipboard}
                 disabled={!project.lyrics}
                 style={{
                    padding: '12px 20px', backgroundColor: '#374151',
                    color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer',
                    fontWeight: 'bold'
                 }}
            >
                📋 가사 복사
            </button>
        </div>
        
        <textarea 
            value={project.lyrics || ''}
            onChange={e => onUpdate({ lyrics: e.target.value })}
            placeholder="가사가 여기에 표시됩니다..."
            style={{ 
                flex: 1, padding: '20px', borderRadius: '8px', backgroundColor: '#111827', 
                border: '1px solid #374151', color: '#e5e7eb', resize: 'none', lineHeight: '1.6', fontFamily: 'monospace' 
            }}
        />
      </div>
    </div>
  );
};

// --- TAB: Sound (Prompt Engineering) ---
const SAMPLE_PROMPTS = [
  {
    label: "💛 Sensual Bachata",
    text: "A sensual bachata track, 72 BPM, key B minor. Smooth requinto guitar, soft 808 bass, warm pad chords, urban-style kick and snare, gentle percussion, emotional atmosphere. Deep reverb, wide stereo, modern bachata groove. Perfect for sensual dancing."
  },
  {
    label: "💙 Urban Bachata",
    text: "Urban bachata, 74 BPM, key A minor. Electric guitar riff, 808 sub bass, rhythmic hihats, trap-influenced drums, smooth R&B pads, clean mix, energetic drop. Modern city-night bachata style."
  },
  {
    label: "🤎 Romantic Traditional Mix",
    text: "Romantic modern-traditional bachata, 86 BPM, key D minor. Requinto melody, acoustic rhythm guitar, bongo and güira, warm bass guitar, soft pads for atmosphere. Clean, emotional, classic dance-floor vibe."
  }
];

const SoundTab = ({ project, onUpdate }: any) => {
  const [loading, setLoading] = useState(false);
  const [isDetectingBPM, setIsDetectingBPM] = useState(false);

  const toggleInstrument = (inst: string) => {
      const newInsts = project.instruments.includes(inst) 
        ? project.instruments.filter((i: string) => i !== inst)
        : [...project.instruments, inst];
      onUpdate({ instruments: newInsts });
  };

  const handleBpmUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      
      if (file.size > 10 * 1024 * 1024) {
          alert('File is too large. Please use a clip under 10MB.');
          return;
      }

      setIsDetectingBPM(true);
      try {
          const base64Data = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.readAsDataURL(file);
              reader.onload = () => {
                  const result = reader.result as string;
                  const base64 = result.split(',')[1];
                  resolve(base64);
              };
              reader.onerror = reject;
          });

          const prompt = "Analyze the tempo of this audio clip. Estimate the BPM (Beats Per Minute). Return ONLY the integer number (e.g. 120). Do not write any other text.";
          
          const response = await genAI.models.generateContent({
              model: 'gemini-2.5-flash',
              contents: {
                  parts: [
                      { text: prompt },
                      {
                          inlineData: {
                              mimeType: file.type,
                              data: base64Data
                          }
                      }
                  ]
              }
          });

          const text = response.text?.trim();
          const bpmMatch = text?.match(/\d+/);
          
          if (bpmMatch) {
              const bpm = parseInt(bpmMatch[0]);
              if (bpm > 0 && bpm < 300) {
                   onUpdate({ bpm });
                   alert(`BPM Detected: ${bpm}`);
              } else {
                   alert('Detected value seems invalid. Please try again.');
              }
          } else {
              alert('Could not detect BPM from the audio.');
          }
      } catch (e) {
          console.error(e);
          alert('Failed to analyze audio.');
      } finally {
          setIsDetectingBPM(false);
          e.target.value = '';
      }
  };

  const generatePrompt = async () => {
      setLoading(true);
      try {
        const structureSummary = project.structure.map((s: SongBlock) => s.type).join(', ');
        
        const prompt = `
          Act as an expert prompt engineer for Suno.ai v3.5.
          Create a HIGHLY OPTIMIZED prompt string for a ${project.genre} (${project.subGenre}) song.
          
          Details:
          - Title: ${project.title}
          - Mood: ${project.mood}
          - Style Description: ${project.styleDescription || 'Standard'}
          - Instruments: ${project.instruments.join(', ')}
          - BPM: ${project.bpm}
          - Key: ${project.key}
          - Vocal: ${project.vocalType}
          - Structure Hints: ${structureSummary}
          
          Target Duration: 3 to 4 minutes.
          
          CRITICAL AUDIO REQUIREMENTS:
          - The beat must be "Steady" and "On the beat" (Jeong-bak).
          - Absolutely NO Rubato or loose rhythm.
          - Must be highly danceable with a consistent tempo.
          
          Instructions:
          1. The prompt should be a comma-separated string of tags describing style, instruments, vibe, and technical details.
          2. Incorporate the "Style Description" into the tags.
          3. Do NOT include the title in the prompt string itself.
          4. Include specific sub-genre tags.
          
          Output ONLY the prompt string.
        `;

        const response = await genAI.models.generateContent({
            model: 'gemini-3-pro-preview',
            contents: prompt
        });
        
        onUpdate({ sunoPrompt: response.text?.trim() });
      } catch (e) {
          alert('Error generating prompt');
      }
      setLoading(false);
  };

  const copyToClipboard = () => {
      navigator.clipboard.writeText(project.sunoPrompt);
      alert('Prompt Copied!');
  };

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto' }}>
        <h2 style={{ borderBottom: '1px solid #374151', paddingBottom: '15px', marginBottom: '20px' }}>🎛️ 사운드 & 프롬프트 (Sound Design)</h2>
        
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '30px', marginBottom: '30px' }}>
            {/* Left Column: Controls */}
            <div>
                <div style={{ marginBottom: '20px' }}>
                    <label style={{ display: 'block', marginBottom: '8px', color: '#9ca3af', fontWeight: 'bold' }}>악기 구성 (Instruments)</label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                        {INSTRUMENTS.map(inst => (
                            <button
                                key={inst}
                                onClick={() => toggleInstrument(inst)}
                                style={{ 
                                    padding: '6px 12px', borderRadius: '15px', border: '1px solid #4b5563', cursor: 'pointer', fontSize: '12px',
                                    backgroundColor: project.instruments.includes(inst) ? '#3b82f6' : 'transparent',
                                    color: 'white'
                                }}
                            >
                                {inst}
                            </button>
                        ))}
                    </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginBottom: '20px' }}>
                    <div>
                         <label style={{ display: 'block', marginBottom: '5px', color: '#9ca3af' }}>BPM</label>
                         <div style={{ display: 'flex', gap: '8px' }}>
                             <input type="number" value={project.bpm} onChange={e => onUpdate({ bpm: parseInt(e.target.value) })} 
                                    style={{ flex: 1, padding: '8px', backgroundColor: '#111827', border: '1px solid #374151', color: 'white', borderRadius: '4px' }} />
                             
                             {/* Hidden File Input */}
                             <input 
                                type="file" 
                                id="bpm-upload"
                                accept="audio/*" 
                                style={{ display: 'none' }}
                                onChange={handleBpmUpload}
                             />
                             <label 
                                htmlFor="bpm-upload"
                                title="Upload audio to detect BPM"
                                style={{ 
                                    padding: '8px 12px', backgroundColor: '#374151', color: 'white', borderRadius: '4px', 
                                    cursor: isDetectingBPM ? 'wait' : 'pointer', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '5px' 
                                }}
                             >
                                {isDetectingBPM ? '⏳' : <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>graphic_eq</span>}
                                {isDetectingBPM ? '' : 'Auto'}
                             </label>
                         </div>
                    </div>
                    <div>
                         <label style={{ display: 'block', marginBottom: '5px', color: '#9ca3af' }}>Key</label>
                         <select value={project.key} onChange={e => onUpdate({ key: e.target.value })}
                                style={{ width: '100%', padding: '8px', backgroundColor: '#111827', border: '1px solid #374151', color: 'white', borderRadius: '4px' }}>
                                {['Cm', 'Dm', 'Em', 'Fm', 'Gm', 'Am', 'Bm', 'C', 'D', 'E', 'F', 'G', 'A', 'B'].map(k => <option key={k} value={k}>{k}</option>)}
                         </select>
                    </div>
                </div>

                <div>
                     <label style={{ display: 'block', marginBottom: '5px', color: '#9ca3af' }}>보컬 타입</label>
                     <select value={project.vocalType} onChange={e => onUpdate({ vocalType: e.target.value })}
                            style={{ width: '100%', padding: '8px', backgroundColor: '#111827', border: '1px solid #374151', color: 'white', borderRadius: '4px' }}>
                            <option>Male Vocal</option>
                            <option>Female Vocal</option>
                            <option>Male & Female Duet</option>
                            <option>Instrumental Only</option>
                     </select>
                </div>
            </div>

            {/* Right Column: Prompt Output */}
            <div style={{ backgroundColor: '#111827', padding: '20px', borderRadius: '12px', border: '1px solid #374151' }}>
                <h3 style={{ marginTop: 0, fontSize: '16px', color: '#e11d48' }}>Final Suno Prompt</h3>
                <textarea 
                    value={project.sunoPrompt || ''}
                    readOnly
                    placeholder="Generatate prompt to see result..."
                    style={{ width: '100%', height: '120px', backgroundColor: 'transparent', border: 'none', color: '#e5e7eb', resize: 'none', fontSize: '14px', lineHeight: '1.5' }}
                />
                <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                    <button 
                        onClick={generatePrompt}
                        disabled={loading}
                        style={{ flex: 1, padding: '10px', backgroundColor: '#e11d48', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}
                    >
                        {loading ? 'Thinking...' : '⚡ 프롬프트 생성 (Generate)'}
                    </button>
                    <button 
                         onClick={copyToClipboard}
                         style={{ padding: '10px', backgroundColor: '#374151', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer' }}
                    >
                        Copy
                    </button>
                </div>

                {/* SAMPLE PROMPTS SECTION */}
                <div style={{ marginTop: '20px', borderTop: '1px solid #374151', paddingTop: '15px' }}>
                    <p style={{ fontSize: '13px', color: '#9ca3af', marginBottom: '10px' }}>📌 Quick Sample Prompts (Bachata)</p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                        {SAMPLE_PROMPTS.map((sample, idx) => (
                            <button 
                                key={idx}
                                onClick={() => onUpdate({ sunoPrompt: sample.text })}
                                style={{ 
                                    padding: '6px 12px', 
                                    backgroundColor: '#1f2937', 
                                    border: '1px solid #374151',
                                    borderRadius: '20px',
                                    color: '#d1d5db',
                                    fontSize: '12px',
                                    cursor: 'pointer',
                                    transition: 'all 0.2s',
                                    whiteSpace: 'nowrap'
                                }}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.backgroundColor = '#374151';
                                    e.currentTarget.style.borderColor = '#6b7280';
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.backgroundColor = '#1f2937';
                                    e.currentTarget.style.borderColor = '#374151';
                                }}
                                title={sample.text}
                            >
                                {sample.label}
                            </button>
                        ))}
                    </div>
                </div>
            </div>
        </div>
        
        <div style={{ padding: '20px', backgroundColor: '#0f172a', borderRadius: '8px', borderLeft: '4px solid #3b82f6', marginBottom: '20px' }}>
             <h4 style={{ margin: '0 0 5px 0', color: '#3b82f6' }}>ℹ️ 사용 방법 (How to Use)</h4>
             <p style={{ margin: 0, fontSize: '13px', color: '#94a3b8' }}>
                1. 위에서 악기와 설정을 조절하고 '프롬프트 생성'을 누르세요.<br/>
                2. 생성된 텍스트를 복사하여 Suno.ai의 'Custom Mode' > 'Style of Music'에 붙여넣으세요.<br/>
                3. 'Lyrics' 탭에서 생성한 가사를 Suno의 가사 입력창에 붙여넣으세요.
             </p>
        </div>
    </div>
  );
};

// --- TAB: Art ---
const ArtTab = ({ project, onUpdate }: any) => {
  const [loading, setLoading] = useState(false);
  const [size, setSize] = useState<'1K'|'2K'|'4K'>('1K');
  const [artStyle, setArtStyle] = useState('Digital Art');

  const generateArt = async () => {
     setLoading(true);
     try {
        const imagePrompt = `Album cover art for a ${project.genre} song titled "${project.title}". 
        Mood: ${project.mood}. 
        Style: ${artStyle}, Professional, High Quality Music Album Cover.
        Elements: ${project.concept || 'Abstract musical vibes'}.
        Visual details: No text, artistic composition, vivid colors matched with mood.`;

        const response = await genAI.models.generateContent({
            model: 'gemini-3-pro-image-preview',
            contents: { parts: [{ text: imagePrompt }] },
            config: {
                imageConfig: { aspectRatio: '1:1', imageSize: size }
            }
        });

        if (response.candidates?.[0]?.content?.parts) {
            for (const part of response.candidates[0].content.parts) {
                if (part.inlineData) {
                    const imageUrl = `data:image/png;base64,${part.inlineData.data}`;
                    onUpdate({ coverImage: imageUrl });
                    break;
                }
            }
        }
     } catch(e) {
         alert('Image generation failed');
     }
     setLoading(false);
  };

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', textAlign: 'center' }}>
        <h2 style={{ borderBottom: '1px solid #374151', paddingBottom: '15px', marginBottom: '20px' }}>🎨 앨범 아트워크 (Cover Art)</h2>
        
        <div style={{ display: 'flex', justifyContent: 'center', gap: '15px', marginBottom: '20px', flexWrap: 'wrap' }}>
             <select value={artStyle} onChange={(e) => setArtStyle(e.target.value)}
                style={{ padding: '10px', borderRadius: '6px', backgroundColor: '#111827', color: 'white', border: '1px solid #374151' }}>
                <option>Digital Art</option>
                <option>Photorealistic</option>
                <option>Anime/Manga</option>
                <option>Oil Painting</option>
                <option>Cyberpunk / Neon</option>
                <option>Vintage Vinyl</option>
                <option>3D Render</option>
                <option>Minimalist</option>
                <option>Abstract Expressionism</option>
            </select>

            <select value={size} onChange={(e: any) => setSize(e.target.value)}
                style={{ padding: '10px', borderRadius: '6px', backgroundColor: '#111827', color: 'white', border: '1px solid #374151' }}>
                <option value="1K">1K (Standard)</option>
                <option value="2K">2K (High Quality)</option>
                <option value="4K">4K (Ultra)</option>
            </select>
            <button onClick={generateArt} disabled={loading}
                style={{ padding: '10px 20px', backgroundColor: '#8b5cf6', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}>
                {loading ? '그리는 중...' : '✨ 이미지 생성하기'}
            </button>
        </div>

        <div style={{ width: '400px', height: '400px', margin: '0 auto', backgroundColor: '#111827', borderRadius: '12px', border: '2px dashed #374151', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
            {project.coverImage ? (
                <img src={project.coverImage} alt="Cover" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
                <span style={{ color: '#4b5563' }}>이미지가 여기에 표시됩니다</span>
            )}
        </div>
        
        {project.coverImage && (
            <a href={project.coverImage} download="cover_art.png" style={{ display: 'inline-block', marginTop: '20px', color: '#8b5cf6', textDecoration: 'underline' }}>이미지 다운로드</a>
        )}
    </div>
  );
};

// --- TAB: Export ---
const ExportTab = ({ project }: any) => {
    const [showBandcampForm, setShowBandcampForm] = useState(false);

    if (showBandcampForm) {
        return <BandcampForm project={project} onCancel={() => setShowBandcampForm(false)} />;
    }

    return (
        <div style={{ maxWidth: '800px', margin: '0 auto', textAlign: 'center' }}>
            <h2 style={{ marginBottom: '30px' }}>🚀 배포 및 공유 (Publish)</h2>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                <div style={{ padding: '30px', backgroundColor: '#111827', borderRadius: '12px', border: '1px solid #374151' }}>
                    <span style={{ fontSize: '40px' }}>☁️</span>
                    <h3>Bandcamp 업로드</h3>
                    <p style={{ color: '#9ca3af', fontSize: '13px' }}>앨범 아트와 메타데이터를 Bandcamp 형식으로 내보냅니다.</p>
                    <button 
                        onClick={() => setShowBandcampForm(true)}
                        style={{ marginTop: '10px', padding: '10px 20px', backgroundColor: '#1da1f2', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}>
                        Bandcamp 설정 열기
                    </button>
                </div>

                <div style={{ padding: '30px', backgroundColor: '#111827', borderRadius: '12px', border: '1px solid #374151' }}>
                    <span style={{ fontSize: '40px' }}>🌍</span>
                    <h3>커뮤니티 공유</h3>
                    <p style={{ color: '#9ca3af', fontSize: '13px' }}>나만의 프롬프트를 다른 크리에이터들과 공유하세요.</p>
                     <button style={{ marginTop: '10px', padding: '10px 20px', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}
                        onClick={() => alert('공유 링크가 클립보드에 복사되었습니다! (Simulation)')}
                     >
                        공유 링크 생성
                    </button>
                </div>
            </div>
        </div>
    );
};

const BandcampForm = ({ project, onCancel }: any) => {
    const [formData, setFormData] = useState({
        trackName: project.title || '',
        price: '1.00',
        about: project.concept ? `A ${project.mood} ${project.genre} track. ${project.concept}` : '',
        lyrics: project.lyrics || '',
        credits: `Produced with Suno Studio Pro\nStyle: ${project.styleDescription || project.genre}`,
        artist: project.djName || '',
        tags: [project.genre, project.subGenre, project.mood].filter(Boolean).join(', '),
        license: 'all_rights', // all_rights, cc
        isrc: '',
        iswc: ''
    });

    const handleChange = (field: string, value: string) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    const handleSave = () => {
        alert('Bandcamp 초안이 저장되었습니다! (Simulation)');
        onCancel();
    };

    return (
        <div style={{ maxWidth: '900px', margin: '0 auto', textAlign: 'left', backgroundColor: '#fff', color: '#333', borderRadius: '4px', overflow: 'hidden' }}>
            <div style={{ padding: '20px', borderBottom: '1px solid #eee', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 'normal' }}>트랙 추가</h2>
                <div style={{ display: 'flex', gap: '10px' }}>
                    <button onClick={handleSave} style={{ padding: '8px 16px', backgroundColor: '#4b9de9', color: 'white', border: 'none', borderRadius: '3px', cursor: 'pointer', fontWeight: 'bold' }}>초안 저장</button>
                    <button onClick={onCancel} style={{ padding: '8px 16px', backgroundColor: 'transparent', color: '#4b9de9', border: 'none', cursor: 'pointer' }}>취소</button>
                </div>
            </div>

            <div style={{ display: 'flex', padding: '20px', gap: '40px' }}>
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    <div>
                        <input 
                            type="text" 
                            value={formData.trackName} 
                            onChange={e => handleChange('trackName', e.target.value)}
                            placeholder="트랙 이름" 
                            style={{ width: '100%', fontSize: '24px', padding: '10px', border: '1px solid #ccc', borderRadius: '3px' }}
                        />
                    </div>
                    <div style={{ padding: '20px', backgroundColor: '#f5f5f5', border: '1px dashed #ccc', textAlign: 'center', color: '#666' }}>
                        <p style={{ margin: 0, fontWeight: 'bold', color: '#4b9de9' }}>오디오 추가</p>
                        <p style={{ margin: '5px 0 0', fontSize: '12px' }}>최대 291MB, .wav, .aif 또는 .flac</p>
                    </div>
                    <div>
                        <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '5px', fontSize: '13px' }}>트랙 가격:</label>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <input 
                                type="number" 
                                value={formData.price} 
                                onChange={e => handleChange('price', e.target.value)}
                                style={{ width: '80px', padding: '5px', border: '1px solid #ccc' }} 
                            />
                            <span style={{ fontSize: '13px', color: '#4b9de9' }}>미국 달러</span>
                        </div>
                    </div>
                    <div>
                        <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '5px', fontSize: '13px' }}>이 트랙에 관하여:</label>
                        <textarea 
                            value={formData.about} 
                            onChange={e => handleChange('about', e.target.value)}
                            style={{ width: '100%', height: '80px', padding: '10px', border: '1px solid #ccc' }} 
                        />
                    </div>
                    <div>
                        <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '5px', fontSize: '13px' }}>가사:</label>
                        <textarea 
                            value={formData.lyrics} 
                            onChange={e => handleChange('lyrics', e.target.value)}
                            style={{ width: '100%', height: '150px', padding: '10px', border: '1px solid #ccc', fontFamily: 'monospace', fontSize: '12px' }} 
                        />
                    </div>
                </div>
                <div style={{ width: '300px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    <div>
                        <div style={{ width: '100%', aspectRatio: '1/1', backgroundColor: '#f5f5f5', border: '1px dashed #ccc', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
                            {project.coverImage ? (
                                <img src={project.coverImage} alt="Cover" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            ) : (
                                <div style={{ textAlign: 'center', padding: '20px' }}>
                                    <p style={{ color: '#4b9de9', fontWeight: 'bold', margin: 0 }}>트랙 아트 업로드</p>
                                </div>
                            )}
                        </div>
                    </div>
                    <div>
                        <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '5px', fontSize: '13px' }}>아티스트:</label>
                        <input 
                            type="text" 
                            value={formData.artist} 
                            onChange={e => handleChange('artist', e.target.value)}
                            placeholder="아티스트 이름" 
                            style={{ width: '100%', padding: '5px', border: '1px solid #ccc' }} 
                        />
                    </div>
                </div>
            </div>
        </div>
    );
};

const root = createRoot(document.getElementById('root')!);
root.render(<App />);