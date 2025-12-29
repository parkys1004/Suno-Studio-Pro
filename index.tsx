import React, { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { GoogleGenAI } from "@google/genai";
import { SpeedInsights } from '@vercel/speed-insights/react';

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
  
  // Reference Song
  referenceSongTitle?: string;
  referenceArtist?: string;

  // Generated Content
  concept?: string;
  generatedTitles: string[];
  structure: SongBlock[];
  lyrics: string;
  excludedThemes?: string;
  sunoPrompt: string;
  coverImage?: string;
  
  // Settings
  instruments: string[];
  vocalType: string;
  djName?: string;
  introStyle?: number;
}

interface SongBlock {
  id: string;
  type: 'Intro' | 'Verse' | 'Chorus' | 'Bridge' | 'Outro' | 'Drop' | 'Instrumental';
  description: string;
  duration: number;
}

interface SamplePrompt {
    label: string;
    text: string;
}

// --- Constants ---
const GENRES = [
  { label: 'Salsa', subgenres: ['Salsa Dura', 'Salsa Romántica', 'Salsa Urbana', 'Salsa Sensual', 'Timba (Cuban)', 'Salsa Funk', 'Salsa Mambo'] },
  { label: 'Bachata', subgenres: ['Bachata Moderna', 'Bachata Sensual', 'Bachata Dominicana'] },
  { label: 'Reggaeton', subgenres: ['Old School', 'Modern', 'Dembow'] },
  { label: 'Pop', subgenres: ['K-Pop', 'Synth Pop', 'Acoustic Pop'] },
  { label: 'EDM', subgenres: ['House', 'Techno', 'Trance'] },
  { label: 'Ballad', subgenres: ['Piano Ballad', 'Power Ballad', 'Rock Ballad'] },
  { label: 'Custom', subgenres: [] }
];

const MOODS = ['Happy', 'Dark', 'Romantic', 'Chill', 'Energetic', 'Melancholic', 'Sexy', 'Festive', 'Dreamy', 'Aggressive'];

const INSTRUMENTS = [
  'Piano', 'Soft Piano', 'Synthesizer', 'Synth Pads', 'Organ',
  'Guitar', 'Requinto (Lead Guitar)', 'Rhythm Guitar', 'Acoustic Guitar', 'Electric Guitar FX', 'Bass', 'Strings',
  'Congas', 'Bongos', 'Timbales', 'Clave', 'Cowbell', 'Guiro', 'Guira', 'Maracas', 'Drums', 'Shaker',
  'Trumpet', 'Trombone', 'Saxophone', 'Brass Section',
  'Backing Vocals', 'Chorus', '808 Bass', 'Violin', 'Cello'
];

const INTRO_STYLES = [
  { id: 1, label: '부드러운 기타 (Classical)', desc: '가장 인기 많은 방식. 깨끗한 리드 기타가 분위기를 리드하며 안정감을 줌. (실패 없는 선택)', sunoTags: '[Clean Lead Guitar Intro], [Melodic Guitar Start], [Classical Bachata Style]' },
  { id: 2, label: '잔잔한 패드 + 기타 (Modern)', desc: '공기감 있는 신스 패드와 얇은 기타 라인. 몽환적이고 로맨틱한 분위기.', sunoTags: '[Dreamy Synth Pad Intro], [Soft Guitar Plucking], [Atmospheric Start], [Modern Romantic]' },
  { id: 3, label: 'Low Bass + 숨소리 (Sensual)', desc: '심장 같은 "쿵-" 베이스와 낮은 보컬 브레스. 섹시하고 텐션이 바로 올라감.', sunoTags: '[Deep Heartbeat Bass Intro], [Breathing ASMR], [Sensual Whisper], [Low Frequency Start]' },
  { id: 4, label: 'ASMR 속삭임 (Intimate)', desc: '귀에 가까운 속삭임, 손가락 튕김(Snap). 파트너와 거리가 좁아지는 느낌.', sunoTags: '[ASMR Whisper Intro], [Close Mic], [Intimate Sound], [Finger Snaps]' },
  { id: 5, label: 'Build-Up (Fade-in)', desc: '기타/패드/베이스가 서서히 커지며 몰입. 인스타 리믹스/DJ 버전 스타일.', sunoTags: '[Slow Fade-in], [Gradual Volume Rise], [Atmospheric Build-up]' },
  { id: 6, label: '딜레이 기타 + 리버브 (Dramatic)', desc: '여운이 긴 기타 소리와 공간감. 감정의 깊이를 자극하는 감성 스타일.', sunoTags: '[Heavy Reverb Guitar], [Delay Effect], [Dramatic Spacious Intro]' },
  { id: 7, label: '스토리 효과음 (Cinematic)', desc: '비, 바람, 파도, 도시 소음 등 환경음으로 시작. 영화적인 몰입감 유도.', sunoTags: '[Rain Sound Effect], [Ocean Waves], [Cinematic Intro], [Ambient Noise Start]' }
];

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
  'Custom': ['Drums', 'Bass', 'Piano', 'Synthesizer']
};

const BLOCK_SAMPLES: Record<string, string[]> = {
  'Intro': [
    'Percussion Intro (Dance Friendly)',
    'Full Band Hit (Immediate Start)',
    'Count-in (1-2-3-4)',
    'Instrumental Hook Intro',
    'DJ Friendly Intro (Percussion only)',
    'Piano Montuno & Percussion'
  ],
  'Verse': [
    'Story begins, rhythmic flow',
    'Melodic storytelling (On-beat)',
    'Rap verse with minimal beat',
    'Building tension',
    'Main Groove (Tight, Elegant)'
  ],
  'Chorus': [
    'Main hook, high energy',
    'Anthemic sing-along',
    'Catchy melody repetition',
    'Harmonized vocals',
    'Powerful drop lead-in',
    'Brass Theme (Short Punchy Phrases)'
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
    'Percussion break',
    'Break + Sharp Brass HIT'
  ],
  'Instrumental': [
    'Guitar Solo',
    'Piano Montuno',
    'Brass Mambo Section',
    'Synth Lead Solo',
    'Percussion Break',
    'Montuno 2 (Peak Energy)'
  ],
  'Outro': [
    'Fade out',
    'Repeat chorus line',
    'Instrumental solo finish',
    'Abrupt ending',
    'DJ Friendly Outro (Beat loop)',
    'Clean Ending (Piano + Percussion)'
  ]
};

const DEFAULT_SAMPLE_PROMPTS = [
  {
    label: "💛 Sensual Bachata",
    text: "[Percussive Intro], [Steady Beat], Sensual bachata, 72 BPM, key B minor, Smooth requinto guitar, soft 808 bass, warm pad chords, gentle percussion, deep reverb. Modern bachata groove. Perfect for sensual dancing."
  },
  {
    label: "💙 Urban Bachata",
    text: "[Percussive Intro], [Steady Beat], Urban bachata, 74 BPM, key A minor. Electric guitar riff, 808 sub bass, rhythmic hihats, trap-influenced drums, smooth R&B pads, clean mix, energetic drop. Modern city-night bachata style."
  },
  {
    label: "🤎 Romantic Traditional Mix",
    text: "[Percussive Intro], [Steady Beat], Romantic modern-traditional bachata, 86 BPM, key D minor. Requinto melody, acoustic rhythm guitar, bongo and güira, warm bass guitar, soft pads for atmosphere. Clean, emotional, classic dance-floor vibe."
  },
  {
    label: "🗽 Classic NY Mambo Break Edition",
    text: "New York ON2 salsa with bright brass, sharp piano montuno, deep congas, and timbales. Add a dancer-friendly structure: intro → main groove → musical break → mambo horns. Include call-and-response between brass and piano. Tight rhythm, energetic, perfect for social dancing. BPM 94, Key Am."
  },
  {
    label: "💃 NY Mambo (ON2 Friendly)",
    text: "[Percussive Intro], [Steady Beat], New York Mambo, 92 BPM, Key Am. Elegant and rhythmic. Piano montuno, light conga, bongo, clave. Strict metronomic timing. Classic brass hits. Clean ending. No pop influence."
  }
];

const STRUCTURE_TEMPLATES = {
  'Custom': [],
  'Standard Pop (3:00)': [
    { type: 'Intro', description: 'Instrumental build up', duration: 4 },
    { type: 'Verse', description: 'Story begins', duration: 16 },
    { type: 'Chorus', description: 'Main hook', duration: 8 },
    { type: 'Verse', description: 'Story develops', duration: 16 },
    { type: 'Chorus', description: 'Main hook', duration: 8 },
    { type: 'Bridge', description: 'Emotional peak', duration: 8 },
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
  'Salsa Dura (Heavy Brass)': [
     { type: 'Intro', description: 'Powerful Brass & Percussion Hit', duration: 8 },
     { type: 'Verse', description: 'Cuerpo (Storytelling)', duration: 16 },
     { type: 'Chorus', description: 'Coro (Main Hook)', duration: 8 },
     { type: 'Verse', description: 'Cuerpo (Development)', duration: 16 },
     { type: 'Chorus', description: 'Coro', duration: 8 },
     { type: 'Bridge', description: 'Montuno (Call & Response)', duration: 16 },
     { type: 'Instrumental', description: 'Mambo (Horn Section Solo)', duration: 8 },
     { type: 'Instrumental', description: 'Percussion Solo (Timbales)', duration: 8 },
     { type: 'Chorus', description: 'Coro Final', duration: 8 },
     { type: 'Outro', description: 'Moña (Improvised Brass) & End', duration: 8 }
  ],
  'Salsa Romántica (Melodic)': [
     { type: 'Intro', description: 'Soft Piano & Saxophone', duration: 8 },
     { type: 'Verse', description: 'Romantic Vocals (Verse 1)', duration: 16 },
     { type: 'Chorus', description: 'Catchy Melodic Hook', duration: 8 },
     { type: 'Verse', description: 'Romantic Vocals (Verse 2)', duration: 16 },
     { type: 'Chorus', description: 'Catchy Melodic Hook', duration: 8 },
     { type: 'Bridge', description: 'Emotional Build-up', duration: 8 },
     { type: 'Chorus', description: 'Final Hook', duration: 8 },
     { type: 'Outro', description: 'Smooth Fade Out', duration: 8 }
  ],
  'Salsa Urbana (Modern)': [
     { type: 'Intro', description: 'Synth & Beat Intro', duration: 4 },
     { type: 'Verse', description: 'R&B Style Vocals', duration: 16 },
     { type: 'Chorus', description: 'Pop-influenced Hook', duration: 8 },
     { type: 'Verse', description: 'Rap/Flow Section', duration: 16 },
     { type: 'Chorus', description: 'Hook', duration: 8 },
     { type: 'Drop', description: 'Dance Break (Urban Beat)', duration: 8 },
     { type: 'Chorus', description: 'Final Hook', duration: 8 },
     { type: 'Outro', description: 'DJ Style Outro', duration: 4 }
  ],
  'Salsa Sensual': [
     { type: 'Intro', description: 'Atmospheric Pads & Piano', duration: 8 },
     { type: 'Verse', description: 'Soft & Breath-y Vocals', duration: 16 },
     { type: 'Chorus', description: 'Melodic Hook', duration: 8 },
     { type: 'Instrumental', description: 'Smooth Body Roll Section', duration: 8 },
     { type: 'Verse', description: 'Building Passion', duration: 16 },
     { type: 'Chorus', description: 'Final Hook', duration: 8 },
     { type: 'Outro', description: 'Gentle End', duration: 8 }
  ],
  'Timba (Cuban Style)': [
     { type: 'Intro', description: 'Complex Rhythmic Intro', duration: 8 },
     { type: 'Verse', description: 'Tema (Main Theme)', duration: 16 },
     { type: 'Chorus', description: 'Coro', duration: 8 },
     { type: 'Instrumental', description: 'Bloque (Rhythmic Break)', duration: 4 },
     { type: 'Bridge', description: 'Montuno 1 (Call & Response)', duration: 16 },
     { type: 'Drop', description: 'Despelote (Funky/Polyrythmic)', duration: 8 },
     { type: 'Bridge', description: 'Montuno 2 (Higher Energy)', duration: 16 },
     { type: 'Outro', description: 'Coda (Big Finish)', duration: 8 }
  ],
  'Salsa Funk/Fusion': [
     { type: 'Intro', description: 'Funky Bass & Guitar Riff', duration: 8 },
     { type: 'Verse', description: 'Groovy Vocals', duration: 16 },
     { type: 'Chorus', description: 'Energetic Hook', duration: 8 },
     { type: 'Instrumental', description: 'Funk Break (Bass Solo)', duration: 8 },
     { type: 'Bridge', description: 'Montuno with Rock Guitar', duration: 16 },
     { type: 'Chorus', description: 'Final Hook', duration: 8 },
     { type: 'Outro', description: 'Jam Session Fade', duration: 8 }
  ],
  'Salsa Mambo (New York Style)': [
     { type: 'Intro', description: 'Jazz-influenced Brass Intro', duration: 8 },
     { type: 'Verse', description: 'Cuerpo (Sophisticated)', duration: 16 },
     { type: 'Chorus', description: 'Coro (Main Hook)', duration: 8 },
     { type: 'Verse', description: 'Cuerpo (Development)', duration: 16 },
     { type: 'Chorus', description: 'Coro', duration: 8 },
     { type: 'Bridge', description: 'Montuno (Piano/Bongo focus)', duration: 16 },
     { type: 'Instrumental', description: 'Mambo Section (Complex Brass)', duration: 16 },
     { type: 'Instrumental', description: 'Moña (Improvised Brass)', duration: 8 },
     { type: 'Chorus', description: 'Coro Final', duration: 8 },
     { type: 'Outro', description: 'Sharp Jazz Finish', duration: 4 }
  ],
  'New York Mambo (ON2 Friendly)': [
     { type: 'Intro', description: 'Piano Montuno & Percussion (Clear Timing)', duration: 4 },
     { type: 'Verse', description: 'Main Groove (Tight, Elegant)', duration: 16 },
     { type: 'Chorus', description: 'Brass Theme (Short Punchy Phrases)', duration: 8 },
     { type: 'Verse', description: 'Groove Variation (Steady Piano)', duration: 8 },
     { type: 'Bridge', description: 'Montuno 1 (Call & Response)', duration: 8 },
     { type: 'Drop', description: 'Break + Sharp Brass HIT', duration: 4 },
     { type: 'Instrumental', description: 'Montuno 2 (Peak Energy)', duration: 16 },
     { type: 'Outro', description: 'Clean Ending (Piano + Percussion)', duration: 8 }
  ],
  'Bachata: Modern Sensual': [
     { type: 'Intro', description: 'Requinto melodic solo', duration: 8 },
     { type: 'Verse', description: 'Soft vocals, romantic', duration: 16 },
     { type: 'Chorus', description: 'Catchy Hook', duration: 8 },
     { type: 'Verse', description: 'Building tension', duration: 16 },
     { type: 'Chorus', description: 'Catchy Hook', duration: 8 },
     { type: 'Instrumental', description: 'Mambo (Guitar Solo)', duration: 8 },
     { type: 'Drop', description: 'Bass & Percussion Break', duration: 4 },
     { type: 'Chorus', description: 'Final Hook', duration: 8 },
     { type: 'Outro', description: 'Guitar fade out', duration: 4 }
  ],
  'Bachata: Classic Sensual': [
     { type: 'Intro', description: 'Simple & Romantic (Soft)', duration: 8 },
     { type: 'Verse', description: 'Emotional Storytelling', duration: 16 },
     { type: 'Chorus', description: 'Melodic Hook', duration: 8 },
     { type: 'Verse', description: 'Story Deepens', duration: 16 },
     { type: 'Chorus', description: 'Melodic Hook', duration: 8 },
     { type: 'Bridge', description: 'Smooth Transition', duration: 8 },
     { type: 'Chorus', description: 'Final Hook', duration: 8 },
     { type: 'Outro', description: 'Gentle Fade', duration: 4 }
  ],
  'Bachata: Fusion (Zouk/R&B)': [
     { type: 'Intro', description: 'Atmospheric Synth Start', duration: 8 },
     { type: 'Verse', description: 'R&B Style Vocals', duration: 16 },
     { type: 'Chorus', description: 'Hook with Bass Drop', duration: 8 },
     { type: 'Instrumental', description: 'Body Roll Section (Beat Stop)', duration: 4 },
     { type: 'Verse', description: 'Building Tension', duration: 8 },
     { type: 'Chorus', description: 'Explosive Hook', duration: 8 },
     { type: 'Bridge', description: 'Zouk Flow (Fluid rhythm)', duration: 8 },
     { type: 'Outro', description: 'Slow fade', duration: 8 }
  ],
  'Bachata: Urban (Hip-Hop)': [
     { type: 'Intro', description: 'Heavy Bass & Trap Hat hints', duration: 4 },
     { type: 'Verse', description: 'Rap/Singing Flow (Swag)', duration: 16 },
     { type: 'Chorus', description: 'Catchy & Rhythmic Hook', duration: 8 },
     { type: 'Verse', description: 'Dynamic Verse (Accents)', duration: 16 },
     { type: 'Chorus', description: 'Hook', duration: 8 },
     { type: 'Drop', description: 'Street Style Drop (Heavy Beat)', duration: 8 },
     { type: 'Outro', description: 'Abrupt Finish or DJ Loop', duration: 4 }
  ],
  'Bachata: Latin Pop': [
     { type: 'Intro', description: 'Pop Synth Intro', duration: 4 },
     { type: 'Verse', description: 'Pop Vocal Melody', duration: 8 },
     { type: 'Chorus', description: 'Anthemic Hook (Sing-along)', duration: 8 },
     { type: 'Verse', description: 'Verse 2', duration: 8 },
     { type: 'Chorus', description: 'Anthemic Hook', duration: 8 },
     { type: 'Bridge', description: 'Dreamy Vocal Layering', duration: 8 },
     { type: 'Chorus', description: 'Final Powerful Chorus', duration: 8 },
     { type: 'Outro', description: 'Radio Edit Fade', duration: 4 }
  ],
  'Bachata: Deep Passion (Erotic)': [
     { type: 'Intro', description: 'Minimalist, Breathing, Close Mic', duration: 8 },
     { type: 'Verse', description: 'Whisper Vocals, Slow build', duration: 16 },
     { type: 'Chorus', description: 'Deep Emotional Hook (Low energy)', duration: 8 },
     { type: 'Verse', description: 'Intimate Storytelling', duration: 16 },
     { type: 'Bridge', description: 'Silence / Heartbeat / Tension', duration: 4 },
     { type: 'Chorus', description: 'Deep Hook', duration: 8 },
     { type: 'Outro', description: 'Lingering Note', duration: 8 }
  ],
  'Bachata: Slow Flow': [
     { type: 'Intro', description: 'Very Slow, Melodic (105 BPM style)', duration: 8 },
     { type: 'Verse', description: 'Long drawn-out notes', duration: 16 },
     { type: 'Chorus', description: 'Wave-like flow', duration: 16 },
     { type: 'Instrumental', description: 'Slow Guitar & Isolations', duration: 8 },
     { type: 'Chorus', description: 'Emotional Peak', duration: 16 },
     { type: 'Outro', description: 'Gentle ending', duration: 8 }
  ]
};

// --- Helper Components ---
const Icon = ({ name }: { name: string }) => <span className="material-symbols-outlined" style={{ fontSize: '1.2em', verticalAlign: 'bottom' }}>{name}</span>;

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
        const prompt = `Generate exactly 5 catchy, creative song titles for a ${project.genre} (${project.subGenre}) song.
        Mood: ${project.mood}.
        Style Description: ${project.styleDescription || 'Not specified'}.
        Topic: ${project.concept || 'Love and Dance'}.
        ${project.referenceSongTitle ? `Reference Song: "${project.referenceSongTitle}" by ${project.referenceArtist}` : ''}
        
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

      {/* Reference Song Section */}
      <div style={{ marginBottom: '30px', padding: '15px', backgroundColor: '#1f2937', borderRadius: '8px', border: '1px solid #374151' }}>
         <label style={{ display: 'block', marginBottom: '10px', color: '#818cf8', fontWeight: 'bold' }}>참고할 노래 (Reference Song)</label>
         <div style={{ display: 'flex', gap: '15px' }}>
             <div style={{ flex: 1 }}>
                <input 
                    type="text" 
                    value={project.referenceSongTitle || ''}
                    onChange={e => onUpdate({ referenceSongTitle: e.target.value })}
                    placeholder="노래 제목 (예: Despacito)"
                    style={{ width: '100%', padding: '10px', backgroundColor: '#111827', border: '1px solid #4b5563', color: 'white', borderRadius: '6px' }}
                />
             </div>
             <div style={{ flex: 1 }}>
                <input 
                    type="text" 
                    value={project.referenceArtist || ''}
                    onChange={e => onUpdate({ referenceArtist: e.target.value })}
                    placeholder="가수 이름 (예: Luis Fonsi)"
                    style={{ width: '100%', padding: '10px', backgroundColor: '#111827', border: '1px solid #4b5563', color: 'white', borderRadius: '6px' }}
                />
             </div>
         </div>
         <p style={{ fontSize: '12px', color: '#9ca3af', marginTop: '8px', display: 'flex', alignItems: 'center', gap: '5px' }}>
             <span className="material-symbols-outlined" style={{ fontSize: '14px' }}>info</span>
             이 노래의 분위기와 스타일이 가사와 프롬프트 생성에 반영됩니다.
         </p>
      </div>

      <div style={{ marginBottom: '30px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
          <label style={{ color: '#d1d5db' }}>AI 제목 추천 (5 Examples)</label>
          <button 
             onClick={generateTitles}
             disabled={loading}
             style={{ padding: '6px 12px', borderRadius: '6px', backgroundColor: '#374151', color: 'white', border: 'none', cursor: 'pointer' }}
          >
            {loading ? '생성 중...' : '제목 5가지 생성 ⚡'}
          </button>
        </div>
        
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          {project.generatedTitles?.length > 0 ? project.generatedTitles.map((t: string, i: number) => (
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
      const newStructure = project.structure.map((block: SongBlock, i: number) => 
        i === index ? { ...block, description: desc } : block
      );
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

        {/* Intro Style Selector (Bachata Focus) */}
        <div style={{ marginTop: '30px', borderTop: '1px solid #374151', paddingTop: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
                <h3 style={{ fontSize: '18px', color: '#e11d48', margin: 0 }}>🎧 인트로 스타일 설정 (Intro Vibe)</h3>
                {project.introStyle && (
                    <button 
                        onClick={() => onUpdate({ introStyle: undefined })}
                        style={{ 
                            fontSize: '12px', padding: '6px 12px', backgroundColor: '#374151', 
                            border: '1px solid #4b5563', color: '#d1d5db', borderRadius: '6px', cursor: 'pointer',
                            display: 'flex', alignItems: 'center', gap: '5px'
                        }}
                        title="선택된 인트로 스타일을 해제합니다"
                    >
                        <span className="material-symbols-outlined" style={{ fontSize: '14px' }}>close</span>
                        선택 해제 (Clear)
                    </button>
                )}
            </div>
            <p style={{ fontSize: '13px', color: '#9ca3af', marginBottom: '20px' }}>
                원하는 인트로 분위기를 선택하면 <strong>가사(Lyrics)</strong>와 <strong>사운드(Prompt)</strong> 생성에 자동으로 반영됩니다.
            </p>
            
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '12px' }}>
                {INTRO_STYLES.map(style => {
                    const isSelected = project.introStyle === style.id;
                    return (
                        <div 
                            key={style.id}
                            onClick={() => onUpdate({ introStyle: style.id })}
                            style={{ 
                                padding: '15px', 
                                backgroundColor: isSelected ? 'rgba(225, 29, 72, 0.15)' : '#1f2937', 
                                border: isSelected ? '1px solid #e11d48' : '1px solid #374151',
                                borderRadius: '8px',
                                cursor: 'pointer',
                                transition: 'all 0.2s',
                                position: 'relative'
                            }}
                        >
                            {isSelected && <div style={{ position: 'absolute', top: '10px', right: '10px', color: '#e11d48' }}>✔</div>}
                            <div style={{ fontWeight: 'bold', fontSize: '14px', marginBottom: '6px', color: isSelected ? '#fbbf24' : 'white' }}>
                                {style.label}
                            </div>
                            <div style={{ fontSize: '12px', color: '#9ca3af', lineHeight: '1.4' }}>
                                {style.desc}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>

        {/* TIP Section */}
        <div style={{ marginTop: '30px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
             <div style={{ padding: '20px', backgroundColor: '#111827', borderRadius: '8px', border: '1px solid #374151' }}>
                <h3 style={{ fontSize: '16px', margin: '0 0 10px 0', color: '#fbbf24' }}>💡 구조 설계 팁 (Structure Tips)</h3>
                <ul style={{ fontSize: '13px', color: '#d1d5db', paddingLeft: '20px', lineHeight: '1.6' }}>
                    <li><strong>3분 이상 곡 만들기:</strong> [Intro] - [Verse] - [Chorus] - [Verse] - [Chorus] - [Bridge] - [Chorus] - [Outro] 구조를 추천합니다.</li>
                    <li><strong>빌드업:</strong> Chorus 전에 Bridge를 배치하면 감정을 고조시킬 수 있습니다.</li>
                    <li><strong>댄스 음악 (정박):</strong> 인트로를 'Percussion Intro'나 'Full Band Hit'로 설정하여 처음부터 박자를 명확히 하세요.</li>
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
                                            newStructure[0] = { ...newStructure[0], description: 'DJ Friendly Intro (Percussion only)' };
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
                                            newStructure[newStructure.length-1] = { ...newStructure[newStructure.length-1], description: 'DJ Friendly Outro (Beat loop)' };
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
                        <div style={{ marginTop: '8px' }}>
                           <button 
                               onClick={() => onUpdate({ djName: 'DJ Doberman' })}
                               style={{ 
                                   background: 'transparent', border: '1px solid #4b5563', borderRadius: '12px', 
                                   color: '#9ca3af', padding: '4px 10px', fontSize: '11px', cursor: 'pointer',
                                   transition: 'all 0.2s', display: 'flex', alignItems: 'center', gap: '5px'
                               }}
                               onMouseEnter={(e) => {e.currentTarget.style.borderColor = '#e11d48'; e.currentTarget.style.color = '#e11d48';}}
                               onMouseLeave={(e) => {e.currentTarget.style.borderColor = '#4b5563'; e.currentTarget.style.color = '#9ca3af';}}
                           >
                               <span className="material-symbols-outlined" style={{ fontSize: '14px' }}>smart_toy</span>
                               Apply "DJ Doberman"
                           </button>
                        </div>
                        <p style={{ fontSize: '11px', color: '#6b7280', margin: '4px 0 0 0' }}>* 이름을 입력하면 가사 생성 시 Intro 또는 Outro 중 한 곳에만 "DJ [Name]" 멘트가 추가됩니다.</p>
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
        
        let introInstruction = '';
        if (project.introStyle) {
            const style = INTRO_STYLES.find(s => s.id === project.introStyle);
            if (style) {
                introInstruction = `
                SPECIAL INTRO INSTRUCTION:
                The user has selected the intro vibe: "${style.label}".
                ${style.desc}
                Please indicate this vibe in the [Intro] section of the lyrics (e.g., [Intro: Clean Lead Guitar Solo] or [Intro: Whisper & Bass]).
                `;
            }
        }

        const referenceInfo = project.referenceSongTitle
            ? `Reference Vibe/Flow: Make the lyrics and rhythm reminiscent of the song "${project.referenceSongTitle}" by ${project.referenceArtist || 'Unknown Artist'}. Capture its emotional tone and rhythmic delivery.`
            : '';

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
          
          ${introInstruction}
          ${referenceInfo}

          Instructions:
          - Reflect the "Style Description" in the choice of words and emotional tone.
          - Target Duration is ${lyricLength}. Adjust the number of lines and stanza length accordingly.
          - If 'Short', keep verses concise. If 'Long' or 'Epic', expand verses and add more depth.
          - Output format: Include the structure tags (e.g., [Verse 1]) before the lyrics.
          
          CRITICAL: DANCEABILITY & RHYTHM (Jeong-bak / 정박):
          - The song must have a comfortable, unchanging, steady beat suitable for social dancing.
          - Lyrics must match this steady rhythm perfectly (On-Beat). 
          - Phrasing should be predictable, rhythmic, and punchy, allowing dancers to easily anticipate the beat.
          - Avoid complex syncopation, rubato, or wordy poetic lines that disrupt the groove.
          - Structure the syllables to fit a strict 4/4 grid (Metronomic).
          - ideally, match phrasing to the Clave (for Salsa) or Martillo (for Bachata) rhythm.
          
          ${project.genre === 'Salsa' ? '- Include distinct "Coro" (Chorus) and "Pregon" (Lead vocal improv) sections. "Coro" lines should be simple and repetitive.' : ''}
          ${project.djName ? `- IMPORTANT: Include a shoutout to "${project.djName}" in EITHER the [Intro] OR the [Outro]. Choose ONE location only. Do NOT repeat it.` : ''}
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
                    {project.introStyle && (
                         <p style={{ margin: '5px 0 0 0', fontSize: '12px', color: '#fbbf24' }}>
                             + Intro: {INTRO_STYLES.find(s => s.id === project.introStyle)?.label}
                         </p>
                    )}
                    {project.referenceSongTitle && (
                        <p style={{ margin: '5px 0 0 0', fontSize: '12px', color: '#818cf8' }}>
                            + Reference: {project.referenceSongTitle} ({project.referenceArtist})
                        </p>
                    )}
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
                <span style={{ color: '#fbbf24' }}>AI가 설정된 길이에 맞춰 가사 줄 수를 조절합니다. (Dance Optimized)</span>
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
const SoundTab = ({ project, onUpdate }: any) => {
  const [loading, setLoading] = useState(false);
  const [isDetectingBPM, setIsDetectingBPM] = useState(false);
  const [strictBeat, setStrictBeat] = useState(() => {
      const danceGenres = ['Salsa', 'Bachata', 'Reggaeton', 'EDM'];
      return danceGenres.includes(project.genre);
  });
  const [samplePrompts, setSamplePrompts] = useState<SamplePrompt[]>([]);
  const [isAddPromptOpen, setIsAddPromptOpen] = useState(false);
  const [newPromptForm, setNewPromptForm] = useState({ label: '', text: '' });

  // Local state for editable prompt
  const [localPrompt, setLocalPrompt] = useState(project.sunoPrompt || '');

  // Sync local prompt when project prompt changes
  useEffect(() => {
      setLocalPrompt(project.sunoPrompt || '');
  }, [project.sunoPrompt]);

  useEffect(() => {
    const savedPrompts = localStorage.getItem('suno_custom_prompts');
    if (savedPrompts) {
        setSamplePrompts(JSON.parse(savedPrompts));
    } else {
        setSamplePrompts(DEFAULT_SAMPLE_PROMPTS);
    }
  }, []);

  const saveSamplePrompts = (prompts: SamplePrompt[]) => {
      setSamplePrompts(prompts);
      localStorage.setItem('suno_custom_prompts', JSON.stringify(prompts));
  };

  const deleteSamplePrompt = (e: React.MouseEvent, index: number) => {
      e.stopPropagation();
      const updated = [...samplePrompts];
      updated.splice(index, 1);
      saveSamplePrompts(updated);
  };

  const handleAddPrompt = () => {
      if (!newPromptForm.label || !newPromptForm.text) {
          alert('Label and Text are required');
          return;
      }
      const updated = [...samplePrompts, newPromptForm];
      saveSamplePrompts(updated);
      setNewPromptForm({ label: '', text: '' });
      setIsAddPromptOpen(false);
  };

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
        let danceInstructions = "";
        let prefixTags = "";
        if (project.introStyle) {
            const style = INTRO_STYLES.find(s => s.id === project.introStyle);
            if (style) {
                prefixTags += `${style.sunoTags}, `;
            }
        }
        let referenceInstruction = "";
        if (project.referenceSongTitle) {
            referenceInstruction = `
            REFERENCE TRACK ANALYSIS:
            - Analyze the likely instrumentation and production style of "${project.referenceSongTitle}" by ${project.referenceArtist || 'Unknown Artist'}.
            - Incorporate characteristic sonic elements of this song into the prompt tags (e.g., specific synth sounds, drum styles, or atmosphere).
            `;
        }
        if (strictBeat) {
            prefixTags += "[Steady Beat], [Constant Tempo], [No Speed Change], [Comfortable Groove], [Dancer Friendly]";
            danceInstructions = `
            CRITICAL AUDIO REQUIREMENTS (Jeong-bak / 정박):
            1. **UNCHANGING STEADY BEAT**: The BPM must remain exactly the same from start to finish. Absolutely NO tempo fluctuations, slowdowns, or speedups.
            2. **COMFORTABLE GROOVE**: The beat should be easy to follow and comfortable for dancers. Not too aggressive, just steady and reliable.
            3. **IMMEDIATE START**: Start with a clear beat or percussion count-in. No long atmospheric intros.
            4. **NO RUBATO**: Do not use expressive timing variations. Keep it metronomic.
            `;
            if (project.genre === 'Salsa') {
                danceInstructions += `
                - Strict Salsa Clave (2-3 or 3-2) must be audible.
                - Instruments: Heavy Brass, Timbales, Congas, Bongo Bell (Campana) on the beat.
                - Piano Montuno must be repetitive and locked to the grid.
                - Brass section (Horns) punching on the beat.
                `;
            } else if (project.genre === 'Bachata') {
                danceInstructions += `
                - Steady Bongo Martillo pattern (no variations).
                - Bass must accent the 1st beat clearly (Bongos and Bass lock).
                - Requinto picking must be precise and rhythmic (Arpeggio style).
                `;
            }
        }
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
          
          ${referenceInstruction}
          ${danceInstructions}
          
          Instructions:
          1. The prompt should be a comma-separated string of tags describing style, instruments, vibe, and technical details.
          2. **IMPORTANT**: The prompt MUST START with these specific tags: "${prefixTags}".
          3. Incorporate the "Style Description" into the tags.
          4. Do NOT include the title in the prompt string itself.
          5. Include specific sub-genre tags.
          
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
      navigator.clipboard.writeText(localPrompt);
      alert('Prompt Copied!');
  };

  const handleSavePrompt = () => {
      onUpdate({ sunoPrompt: localPrompt });
      const btn = document.getElementById('save-prompt-btn');
      if (btn) {
          const originalText = btn.innerText;
          btn.innerText = 'Saved!';
          setTimeout(() => { btn.innerText = originalText; }, 1500);
      }
  };

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto' }}>
        <h2 style={{ borderBottom: '1px solid #374151', paddingBottom: '15px', marginBottom: '20px' }}>🎛️ 사운드 & 프롬프트 (Sound Design)</h2>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '30px', marginBottom: '30px' }}>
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
                <div style={{ marginBottom: '20px', padding: '12px', backgroundColor: '#1f2937', borderRadius: '8px', border: strictBeat ? '1px solid #10b981' : '1px solid #374151' }}>
                    <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', justifyContent: 'space-between' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                             <span style={{ fontSize: '20px' }}>💃</span>
                             <div>
                                 <span style={{ display: 'block', fontWeight: 'bold', color: strictBeat ? '#10b981' : '#d1d5db' }}>Strict Dance Mode (정박)</span>
                                 <span style={{ fontSize: '11px', color: '#9ca3af' }}>인트로 부터 칼박자 유지 (No Rubato).</span>
                             </div>
                        </div>
                        <div 
                            onClick={() => setStrictBeat(!strictBeat)}
                            style={{ 
                                width: '40px', height: '22px', backgroundColor: strictBeat ? '#10b981' : '#4b5563', 
                                borderRadius: '12px', position: 'relative', transition: 'background 0.2s' 
                            }}
                        >
                            <div style={{ 
                                width: '18px', height: '18px', backgroundColor: 'white', borderRadius: '50%', 
                                position: 'absolute', top: '2px', left: strictBeat ? '20px' : '2px', transition: 'left 0.2s' 
                            }} />
                        </div>
                    </label>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginBottom: '20px' }}>
                    <div>
                         <label style={{ display: 'block', marginBottom: '5px', color: '#9ca3af' }}>BPM</label>
                         <div style={{ display: 'flex', gap: '8px' }}>
                             <input type="number" value={project.bpm} onChange={e => onUpdate({ bpm: parseInt(e.target.value) })} 
                                    style={{ flex: 1, padding: '8px', backgroundColor: '#111827', border: '1px solid #374151', color: 'white', borderRadius: '4px' }} />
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
            <div style={{ backgroundColor: '#111827', padding: '20px', borderRadius: '12px', border: '1px solid #374151' }}>
                <h3 style={{ marginTop: 0, fontSize: '16px', color: '#e11d48' }}>Final Suno Prompt</h3>
                {project.introStyle && (
                    <div style={{ marginBottom: '10px', padding: '8px', backgroundColor: '#374151', borderRadius: '4px', fontSize: '12px' }}>
                        <strong style={{ color: '#fbbf24' }}>Active Intro Style:</strong> {INTRO_STYLES.find(s => s.id === project.introStyle)?.label}
                    </div>
                )}
                {project.referenceSongTitle && (
                    <div style={{ marginBottom: '10px', padding: '8px', backgroundColor: '#374151', borderRadius: '4px', fontSize: '12px' }}>
                         <strong style={{ color: '#818cf8' }}>Reference Track:</strong> {project.referenceSongTitle} ({project.referenceArtist})
                    </div>
                )}
                <textarea 
                    value={localPrompt}
                    onChange={(e) => setLocalPrompt(e.target.value)}
                    placeholder="Generatate prompt or type manually here..."
                    style={{ 
                        width: '100%', 
                        height: '140px', 
                        backgroundColor: '#111827', 
                        border: '1px solid #4b5563', 
                        color: '#e5e7eb', 
                        resize: 'vertical', 
                        fontSize: '14px', 
                        lineHeight: '1.5', 
                        padding: '10px',
                        borderRadius: '6px',
                        fontFamily: 'monospace',
                        outline: 'none'
                    }}
                    onFocus={(e) => e.target.style.borderColor = '#e11d48'}
                    onBlur={(e) => e.target.style.borderColor = '#4b5563'}
                />
                <div style={{ display: 'flex', gap: '10px', marginTop: '15px' }}>
                    <button 
                        onClick={generatePrompt}
                        disabled={loading}
                        style={{ flex: 2, padding: '10px', backgroundColor: '#e11d48', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}
                    >
                        {loading ? 'Thinking...' : '⚡ Generate'}
                    </button>
                    <button 
                         id="save-prompt-btn"
                         onClick={handleSavePrompt}
                         style={{ flex: 1, padding: '10px', backgroundColor: '#059669', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}
                    >
                        Save
                    </button>
                    <button 
                         onClick={copyToClipboard}
                         style={{ flex: 1, padding: '10px', backgroundColor: '#374151', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer' }}
                    >
                        Copy
                    </button>
                </div>
                <div style={{ marginTop: '20px', borderTop: '1px solid #374151', paddingTop: '15px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                        <p style={{ fontSize: '13px', color: '#9ca3af', margin: 0 }}>📌 Quick Sample Prompts (Dance Focus)</p>
                        <button 
                            onClick={() => setIsAddPromptOpen(true)}
                            style={{ 
                                background: 'transparent', border: '1px solid #4b5563', color: '#9ca3af',
                                borderRadius: '4px', padding: '2px 8px', fontSize: '11px', cursor: 'pointer'
                            }}
                        >
                            + Add Custom
                        </button>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                        {samplePrompts.map((sample, idx) => (
                            <div 
                                key={idx}
                                style={{ position: 'relative', display: 'inline-flex' }}
                            >
                                <button 
                                    onClick={() => onUpdate({ sunoPrompt: sample.text })}
                                    style={{ 
                                        padding: '6px 28px 6px 12px', 
                                        backgroundColor: '#1f2937', 
                                        border: '1px solid #374151',
                                        borderRadius: '20px',
                                        color: '#d1d5db',
                                        fontSize: '12px',
                                        cursor: 'pointer',
                                        transition: 'all 0.2s',
                                        whiteSpace: 'nowrap',
                                        maxWidth: '200px',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis'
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
                                <span 
                                    onClick={(e) => deleteSamplePrompt(e, idx)}
                                    style={{ 
                                        position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)',
                                        fontSize: '14px', color: '#ef4444', cursor: 'pointer',
                                        opacity: 0.6
                                    }}
                                    onMouseEnter={(e) => e.currentTarget.style.opacity = '1'}
                                    onMouseLeave={(e) => e.currentTarget.style.opacity = '0.6'}
                                >
                                    &times;
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
        {isAddPromptOpen && (
            <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 3000, backdropFilter: 'blur(4px)' }}>
                <div style={{ backgroundColor: '#1f2937', padding: '24px', borderRadius: '16px', border: '1px solid #374151', width: '400px', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)' }}>
                    <h3 style={{ margin: '0 0 16px 0', fontSize: '18px', color: 'white' }}>Add Custom Prompt</h3>
                    <div style={{ marginBottom: '16px' }}>
                        <label style={{ display: 'block', fontSize: '13px', color: '#9ca3af', marginBottom: '4px' }}>Label (Name)</label>
                        <input 
                            autoFocus
                            type="text" 
                            placeholder="e.g. My Favorite Jazz"
                            value={newPromptForm.label}
                            onChange={(e) => setNewPromptForm({...newPromptForm, label: e.target.value})}
                            style={{ width: '100%', padding: '10px', backgroundColor: '#374151', border: '1px solid #4b5563', color: 'white', borderRadius: '6px' }}
                        />
                    </div>
                    <div style={{ marginBottom: '24px' }}>
                        <label style={{ display: 'block', fontSize: '13px', color: '#9ca3af', marginBottom: '4px' }}>Prompt Text</label>
                        <textarea 
                            placeholder="Paste your prompt here..."
                            value={newPromptForm.text}
                            onChange={(e) => setNewPromptForm({...newPromptForm, text: e.target.value})}
                            style={{ width: '100%', height: '100px', padding: '10px', backgroundColor: '#374151', border: '1px solid #4b5563', color: 'white', borderRadius: '6px', resize: 'none' }}
                        />
                    </div>
                    <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                        <button 
                            onClick={() => setIsAddPromptOpen(false)}
                            style={{ padding: '8px 16px', backgroundColor: 'transparent', color: '#9ca3af', border: 'none', cursor: 'pointer' }}
                        >
                            Cancel
                        </button>
                        <button 
                            onClick={handleAddPrompt}
                            style={{ padding: '8px 16px', backgroundColor: '#e11d48', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}
                        >
                            Save Prompt
                        </button>
                    </div>
                </div>
            </div>
        )}
        <div style={{ padding: '20px', backgroundColor: '#0f172a', borderRadius: '8px', borderLeft: '4px solid #3b82f6', marginBottom: '20px' }}>
             <h4 style={{ margin: '0 0 5px 0', color: '#3b82f6' }}>ℹ️ 사용 방법 (How to Use)</h4>
             <p style={{ margin: 0, fontSize: '13px', color: '#94a3b8' }}>
                1. 위에서 악기와 설정을 조절하고 '프롬프트 생성'을 누르세요.<br/>
                2. 'Strict Dance Mode'를 켜면 <strong>[Percussive Intro]</strong> 태그가 추가되어 인트로가 빨라집니다.<br/>
                3. 생성된 텍스트를 복사하여 Suno.ai의 'Custom Mode' &gt; 'Style of Music'에 붙여넣으세요.<br/>
                4. 'Lyrics' 탭에서 생성한 가사를 Suno의 가사 입력창에 붙여넣으세요.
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
                    const imageUrl = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
                    onUpdate({ coverImage: imageUrl });
                    break;
                }
            }
        }
     } catch(e) {
         console.error(e);
         alert('이미지 생성에 실패했습니다. 다시 시도해주세요.');
     }
     setLoading(false);
  };

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', textAlign: 'center' }}>
        <h2 style={{ borderBottom: '1px solid #374151', paddingBottom: '15px', marginBottom: '20px' }}>🎨 앨범 아트워크 (Cover Art)</h2>
        
        <div style={{ marginBottom: '30px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '15px' }}>
             <div style={{ backgroundColor: '#1f2937', padding: '15px', borderRadius: '8px', width: '100%', maxWidth: '600px' }}>
                <p style={{ color: '#9ca3af', fontSize: '14px', margin: '0 0 10px 0' }}>
                    현재 프로젝트 제목: <strong style={{ color: 'white' }}>{project.title}</strong>
                </p>
                <p style={{ color: '#6b7280', fontSize: '12px', margin: 0 }}>
                    AI가 제목을 바탕으로 자동으로 앨범 아트를 디자인합니다.
                </p>
             </div>
             
             <div style={{ display: 'flex', justifyContent: 'center', gap: '15px', flexWrap: 'wrap', width: '100%', maxWidth: '600px' }}>
                 <select value={artStyle} onChange={(e) => setArtStyle(e.target.value)}
                    style={{ padding: '10px', borderRadius: '8px', backgroundColor: '#111827', color: 'white', border: '1px solid #4b5563', flex: 1 }}>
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
                    style={{ padding: '10px', borderRadius: '8px', backgroundColor: '#111827', color: 'white', border: '1px solid #4b5563', width: '80px' }}>
                    <option value="1K">1K</option>
                    <option value="2K">2K</option>
                    <option value="4K">4K</option>
                </select>
            </div>
             
             <button onClick={generateArt} disabled={loading}
                style={{ 
                    padding: '12px 30px', 
                    backgroundColor: '#8b5cf6', 
                    color: 'white', 
                    border: 'none', 
                    borderRadius: '8px', 
                    fontWeight: 'bold', 
                    cursor: loading ? 'wait' : 'pointer', 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '10px',
                    fontSize: '16px',
                    boxShadow: '0 4px 6px -1px rgba(139, 92, 246, 0.3)',
                    transition: 'all 0.2s',
                    width: '100%',
                    maxWidth: '300px',
                    justifyContent: 'center'
                }}
                onMouseEnter={(e) => !loading && (e.currentTarget.style.backgroundColor = '#7c3aed')}
                onMouseLeave={(e) => !loading && (e.currentTarget.style.backgroundColor = '#8b5cf6')}
            >
                {loading ? (
                    <>
                        <span className="material-symbols-outlined spin">sync</span>
                        생성 중...
                    </>
                ) : project.coverImage ? (
                    <>
                        <span className="material-symbols-outlined">refresh</span>
                        마음에 안 들어요, 다시 생성하기
                    </>
                ) : (
                    <>
                        <span className="material-symbols-outlined">auto_awesome</span>
                        AI 이미지 자동 생성
                    </>
                )}
            </button>
        </div>

        <div style={{ width: '400px', height: '400px', margin: '0 auto', backgroundColor: '#111827', borderRadius: '12px', border: '2px dashed #374151', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)', position: 'relative' }}>
            {loading && (
                <div style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(17, 24, 39, 0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', flexDirection: 'column', zIndex: 10 }}>
                    <div style={{ border: '4px solid rgba(255,255,255,0.1)', borderTop: '4px solid #8b5cf6', borderRadius: '50%', width: '40px', height: '40px', animation: 'spin 1s linear infinite', marginBottom: '15px' }}></div>
                    <span style={{ fontSize: '14px', fontWeight: '500' }}>AI가 그림을 그리는 중입니다...</span>
                </div>
            )}
            {project.coverImage ? (
                <img src={project.coverImage} alt="Cover" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', color: '#4b5563' }}>
                    <span className="material-symbols-outlined" style={{ fontSize: '48px', marginBottom: '10px' }}>image</span>
                    <span style={{ fontSize: '14px' }}>이미지가 여기에 표시됩니다</span>
                </div>
            )}
        </div>
        
        {project.coverImage && (
            <div style={{ marginTop: '25px' }}>
                <a 
                    href={project.coverImage} 
                    download={`${project.title.replace(/\s+/g, '_') || 'cover'}_art.png`} 
                    style={{ 
                        display: 'inline-flex', alignItems: 'center', gap: '8px',
                        padding: '10px 20px', backgroundColor: '#374151', color: 'white', 
                        textDecoration: 'none', borderRadius: '6px', fontSize: '14px', 
                        border: '1px solid #4b5563', transition: 'background 0.2s'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#4b5563'}
                    onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#374151'}
                >
                    <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>download</span>
                    이미지 다운로드 (PNG)
                </a>
            </div>
        )}
        
        <style>{`
            @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
            .spin { animation: spin 1s linear infinite; }
        `}</style>
    </div>
  );
};

// --- TAB: Export ---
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

const ExportTab = ({ project, onExportJSON }: any) => {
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
                    <span style={{ fontSize: '40px' }}>💾</span>
                    <h3>프로젝트 저장</h3>
                    <p style={{ color: '#9ca3af', fontSize: '13px' }}>현재 프로젝트를 JSON 파일로 다운로드합니다.</p>
                     <button style={{ marginTop: '10px', padding: '10px 20px', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}
                        onClick={onExportJSON}
                     >
                        프로젝트 파일 다운로드
                    </button>
                </div>
            </div>
        </div>
    );
};

// --- Studio Component ---
const Studio = ({ project, onUpdate, onBack, onExportJSON }: { project: Project, onUpdate: (u: Partial<Project>) => void, onBack: () => void, onExportJSON: () => void }) => {
  const [activeTab, setActiveTab] = useState<StudioTab>('CONCEPT');

  const renderContent = () => {
    switch(activeTab) {
      case 'CONCEPT': return <ConceptTab project={project} onUpdate={onUpdate} />;
      case 'STRUCTURE': return <StructureTab project={project} onUpdate={onUpdate} />;
      case 'LYRICS': return <LyricsTab project={project} onUpdate={onUpdate} />;
      case 'SOUND': return <SoundTab project={project} onUpdate={onUpdate} />;
      case 'ART': return <ArtTab project={project} onUpdate={onUpdate} />;
      case 'EXPORT': return <ExportTab project={project} onExportJSON={onExportJSON} />;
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

// --- Dashboard Component ---
const Dashboard = ({ projects, onCreate, onOpen, onDelete, onExport }: any) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newProjectForm, setNewProjectForm] = useState({ genre: 'Salsa', subGenre: 'Salsa Dura', mood: 'Romantic', title: '' });
  
  // State for delete confirmation modal
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const handleCreate = () => {
    onCreate(newProjectForm);
    setIsModalOpen(false);
    // Reset form defaults
    setNewProjectForm({ genre: 'Salsa', subGenre: 'Salsa Dura', mood: 'Romantic', title: '' });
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

  // Helper to open delete confirmation
  const requestDelete = (e: React.MouseEvent, id: string) => {
      e.stopPropagation();
      setDeleteId(id);
  };

  // Confirm deletion
  const confirmDelete = () => {
      if (deleteId) {
          onDelete(deleteId);
          setDeleteId(null);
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
                     {/* Action Buttons */}
                     <div style={{ position: 'absolute', top: '12px', right: '12px', display: 'flex', gap: '8px', zIndex: 10 }}>
                         <button 
                            onClick={(e) => { e.stopPropagation(); onExport(p); }}
                            style={{ 
                                background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', border: 'none', 
                                color: '#fff', cursor: 'pointer', width: '32px', height: '32px', borderRadius: '50%',
                                display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'background 0.2s'
                            }}
                            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#3b82f6'}
                            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'rgba(0,0,0,0.6)'}
                            title="Download JSON"
                         >
                            <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>download</span>
                         </button>
                         <button 
                            onClick={(e) => requestDelete(e, p.id)}
                            style={{ 
                                background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', border: 'none', 
                                color: '#fff', cursor: 'pointer', width: '32px', height: '32px', borderRadius: '50%',
                                display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'background 0.2s'
                            }}
                            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#ef4444'}
                            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'rgba(0,0,0,0.6)'}
                            title="Delete"
                         >
                            <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>close</span>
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

      {/* Delete Confirmation Modal */}
      {deleteId && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, backdropFilter: 'blur(4px)' }}>
            <div style={{ backgroundColor: '#1f2937', padding: '24px', borderRadius: '16px', border: '1px solid #374151', width: '320px', textAlign: 'center', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)' }}>
                <span className="material-symbols-outlined" style={{ fontSize: '48px', color: '#ef4444', marginBottom: '16px' }}>warning</span>
                <h3 style={{ margin: '0 0 8px 0', fontSize: '20px', color: 'white' }}>프로젝트 삭제</h3>
                <p style={{ color: '#9ca3af', fontSize: '14px', marginBottom: '24px', lineHeight: '1.5' }}>
                    정말로 이 프로젝트를 삭제하시겠습니까?<br/>
                    <span style={{ fontSize: '12px', color: '#6b7280' }}>(삭제된 데이터는 복구할 수 없습니다)</span>
                </p>
                <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                    <button 
                        onClick={() => setDeleteId(null)}
                        style={{ padding: '10px 20px', backgroundColor: '#374151', color: 'white', border: '1px solid #4b5563', borderRadius: '8px', cursor: 'pointer', fontSize: '14px' }}
                    >
                        취소 (Cancel)
                    </button>
                    <button 
                        onClick={confirmDelete}
                        style={{ padding: '10px 20px', backgroundColor: '#ef4444', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '14px' }}
                    >
                        삭제 (Delete)
                    </button>
                </div>
            </div>
        </div>
      )}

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

// --- Main App Component ---
const App = () => {
  const [view, setView] = useState<ViewState>('DASHBOARD');
  const [projects, setProjects] = useState<Project[]>([]);
  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null);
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

  // Save projects whenever they change
  useEffect(() => {
    if (!isLoaded) return;
    localStorage.setItem('suno_projects', JSON.stringify(projects));
    setLastSaved(Date.now());
  }, [projects, isLoaded]);

  const createProject = (template: Partial<Project>) => {
    const genre = template.genre || 'Salsa';
    // Use fallback for Custom or unknown genres
    const defaultInstruments = GENRE_DEFAULTS[genre] || GENRE_DEFAULTS['Custom'];

    const newProject: Project = {
      id: Date.now().toString(),
      title: template.title || 'Untitled Project',
      genre: genre,
      subGenre: template.subGenre || (genre === 'Custom' ? 'Alternative' : 'Salsa Dura'),
      mood: template.mood || 'Romantic',
      styleDescription: '',
      bpm: template.bpm || 95,
      key: template.key || 'Cm',
      createdAt: Date.now(),
      generatedTitles: [],
      // Dance Optimized Structure (~2:30 - 3:00)
      structure: [
        { id: '1', type: 'Intro', description: 'Percussion Intro (4 bars)', duration: 4 },
        { id: '2', type: 'Verse', description: 'Verse 1 (Storytelling)', duration: 16 },
        { id: '3', type: 'Chorus', description: 'Main Hook', duration: 8 },
        { id: '4', type: 'Verse', description: 'Verse 2 (Development)', duration: 16 },
        { id: '5', type: 'Chorus', description: 'Main Hook', duration: 8 },
        { id: '6', type: 'Bridge', description: 'Breakdown / Tension', duration: 8 },
        { id: '7', type: 'Chorus', description: 'Final Powerful Hook', duration: 8 },
        { id: '8', type: 'Outro', description: 'Fade out / DJ Loop', duration: 4 }
      ],
      lyrics: '',
      excludedThemes: '',
      sunoPrompt: '',
      instruments: defaultInstruments,
      vocalType: 'Male & Female Duet',
      djName: '',
      introStyle: undefined,
      referenceSongTitle: '',
      referenceArtist: ''
    };
    setProjects([newProject, ...projects]);
    setCurrentProjectId(newProject.id);
    setView('STUDIO');
  };

  const updateProject = (id: string, updates: Partial<Project>) => {
    setProjects(prev => prev.map(p => p.id === id ? { ...p, ...updates } : p));
  };

  const deleteProject = (id: string) => {
    // Note: Confirmation is handled in the UI (Dashboard Modal) before calling this
    setProjects(prev => prev.filter(p => p.id !== id));
    if (currentProjectId === id) {
      setCurrentProjectId(null);
      setView('DASHBOARD');
    }
  };

  const exportProject = (project: Project) => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(project, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", `${project.title.replace(/\s+/g, '_') || 'project'}.json`);
    document.body.appendChild(downloadAnchorNode); // required for firefox
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const importProject = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const imported = JSON.parse(event.target?.result as string);
        if (!imported.genre || !imported.structure) {
             throw new Error("Invalid project file");
        }
        // Generate new ID to avoid collisions, but allow keeping title
        // Also ensure array fields exist for backward compatibility
        const newProject = { 
            generatedTitles: [], 
            instruments: [],
            ...imported, 
            id: Date.now().toString(), 
            title: imported.title + ' (Imported)' 
        }; 
        setProjects(prev => [newProject, ...prev]);
        alert('프로젝트를 성공적으로 불러왔습니다!');
      } catch (err) {
        alert('파일을 불러오는데 실패했습니다. 올바른 프로젝트 파일인지 확인해주세요.');
      }
    };
    reader.readAsText(file);
    e.target.value = ''; // Reset input
  };

  const remixProject = (originalProject: Project) => {
      const newProject: Project = {
          ...originalProject,
          id: Date.now().toString(),
          title: `${originalProject.title} Remix`,
          createdAt: Date.now()
      };
      setProjects([newProject, ...projects]);
      setCurrentProjectId(newProject.id);
      // View is already STUDIO, but this ensures we are looking at the new project ID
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
        
        {view === 'DASHBOARD' && (
             <div style={{ display: 'flex', gap: '10px' }}>
                <input 
                    type="file" 
                    id="import-json" 
                    accept=".json" 
                    style={{ display: 'none' }} 
                    onChange={importProject}
                />
                <label 
                    htmlFor="import-json"
                    style={{ 
                        display: 'flex', alignItems: 'center', gap: '5px',
                        padding: '8px 16px', backgroundColor: '#374151', color: 'white', 
                        borderRadius: '8px', fontSize: '13px', cursor: 'pointer', border: '1px solid #4b5563',
                        transition: 'background 0.2s'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#4b5563'}
                    onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#374151'}
                >
                    <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>folder_open</span>
                    📂 프로젝트 불러오기
                </label>
             </div>
        )}

        {currentProject && view === 'STUDIO' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
            <div style={{ fontSize: '14px', color: '#9ca3af' }}>
              {currentProject.title} <span style={{ margin: '0 10px' }}>/</span> {currentProject.genre === 'Custom' ? currentProject.subGenre : currentProject.genre}
            </div>
            {lastSaved && (
               <div style={{ fontSize: '12px', color: '#6b7280', display:'flex', alignItems:'center', gap:'4px' }}>
                  <span className="material-symbols-outlined" style={{ fontSize: '14px' }}>cloud_done</span>
                  Saved
               </div>
            )}
            <button 
                onClick={() => remixProject(currentProject)}
                title="Create a copy to experiment"
                style={{ 
                    background: 'transparent', border: '1px solid #6366f1', color: '#818cf8', 
                    cursor: 'pointer', borderRadius: '4px', padding: '4px 8px',
                    display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px'
                }}
                onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'rgba(99, 102, 241, 0.1)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
            >
                <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>content_copy</span>
                Remix
            </button>
            <button 
                onClick={() => exportProject(currentProject)}
                title="Download Project JSON"
                style={{ 
                    background: 'transparent', border: '1px solid #4b5563', color: '#9ca3af', 
                    cursor: 'pointer', borderRadius: '4px', padding: '4px 8px',
                    display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px'
                }}
            >
                <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>download</span>
                Save File
            </button>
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
            onExport={exportProject}
          />
        )}
        {view === 'STUDIO' && currentProject && (
          <Studio 
            project={currentProject} 
            onUpdate={(updates) => updateProject(currentProject.id, updates)}
            onBack={() => setView('DASHBOARD')}
            onExportJSON={() => exportProject(currentProject)}
          />
        )}
      </main>
      <SpeedInsights />
    </div>
  );
};

const root = createRoot(document.getElementById('root')!);
root.render(<App />);