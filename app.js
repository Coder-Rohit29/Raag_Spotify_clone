/**
 * Mumbattan Music Player — Core Application Logic
 * Architecture: Vanilla JS SPA (Model-View-Controller lite)
 */

// ============================================================================
// 1. DATA MODELS & STATE
// ============================================================================

// Simulated music library (using free/royalty-free audio samples)
const MUSIC_LIBRARY = [
    {
        id: 't1',
        title: 'Neon Drift',
        artist: 'Cyber Synth',
        cover: 'https://images.unsplash.com/photo-1614613535308-eb5fbd3d2c17?auto=format&fit=crop&w=300&q=80',
        url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
        duration: 372, // seconds
        genre: 'electronic'
    },
    {
        id: 't2',
        title: 'Midnight Run',
        artist: 'The Vibe Cartel',
        cover: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=300&q=80',
        url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3',
        duration: 425,
        genre: 'hip hop'
    },
    {
        id: 't3',
        title: 'Concrete Jungle',
        artist: 'Urban Beats',
        cover: 'https://images.unsplash.com/photo-1493225457124-a1a2a5f5f9af?auto=format&fit=crop&w=300&q=80',
        url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3',
        duration: 344,
        genre: 'hip hop'
    },
    {
        id: 't4',
        title: 'Electric Pulse',
        artist: 'Voltage',
        cover: 'https://images.unsplash.com/photo-1550684376-efcbd6e3f031?auto=format&fit=crop&w=300&q=80',
        url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3',
        duration: 302,
        genre: 'electronic'
    },
    {
        id: 't5',
        title: 'Coffee Shop Days',
        artist: 'Chillhop Records',
        cover: 'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=300&q=80',
        url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-5.mp3',
        duration: 353,
        genre: 'lofi'
    },
    {
        id: 't6',
        title: 'Heavy Metal Gears',
        artist: 'Iron Clad',
        cover: 'https://images.unsplash.com/photo-1511735111819-9a3f7709049c?auto=format&fit=crop&w=300&q=80',
        url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-6.mp3',
        duration: 289,
        genre: 'rock'
    }
];

const PLAYLISTS = {
    'midnight-run': { name: 'Midnight Run', tracks: ['t2', 't3', 't1', 't4'] },
    'spider-verse': { name: 'Spider-Verse Score', tracks: ['t3', 't2', 't6'] },
    'mix-1': { name: 'Neon Streets', tracks: ['t1', 't4', 't5'] },
    'mix-2': { name: 'Brooklyn Drill', tracks: ['t3', 't2', 't6'] },
    'all': { name: 'All Tracks', tracks: ['t1', 't2', 't3', 't4', 't5', 't6'] }
};

// Global App State
const state = {
    currentUser: null,
    currentScreen: 'splash',
    queue: [],
    queueIndex: 0,
    isPlaying: false,
    isShuffle: false,
    repeatMode: 0, // 0: off, 1: all, 2: one
    eqBands: [0, 0, 0, 0, 0], // -12 to +12
    spatialAudio: false
};


// ============================================================================
// 2. UTILITIES
// ============================================================================

const $ = id => document.getElementById(id);
const $$ = selector => document.querySelectorAll(selector);

const formatTime = (seconds) => {
    if (isNaN(seconds)) return '0:00';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
};

const showToast = (message, duration = 3000) => {
    const toast = $('toast');
    toast.textContent = message;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), duration);
};


// ============================================================================
// 3. ROUTER & NAVIGATION
// ============================================================================

const Router = {
    init() {
        window.addEventListener('hashchange', this.handleRoute.bind(this));
        
        // Initial route handling with Splash Screen logic
        if (!window.location.hash || window.location.hash === '#splash') {
            window.location.hash = '#splash';
            this.handleRoute();
            
            // Auto-redirect after splash (3 seconds)
            setTimeout(() => {
                if (Auth.checkAuth()) {
                    window.location.hash = '#home';
                } else {
                    window.location.hash = '#login';
                }
            }, 2500);
        } else {
            this.handleRoute();
        }
    },

    handleRoute() {
        let hash = window.location.hash.substring(1) || 'splash';
        
        // Auth Guards
        if (['home', 'search', 'playlist', 'now-playing', 'lyrics', 'equalizer'].includes(hash)) {
            if (!Auth.checkAuth()) {
                window.location.hash = '#login';
                return;
            }
        }
        if (['login', 'signup'].includes(hash) && Auth.checkAuth()) {
            window.location.hash = '#home';
            return;
        }

        // Hide all screens
        $$('.screen').forEach(el => el.classList.remove('active'));
        
        // Show target screen
        const targetScreen = $(`screen-${hash}`);
        if (targetScreen) {
            targetScreen.classList.add('active');
            state.currentScreen = hash;
            this.updateNavUI(hash);
            this.updateMiniPlayerVisibility(hash);
            
            // Screen-specific triggers
            if (hash === 'home') UI.renderHome();
            if (hash === 'playlist') UI.renderPlaylist('midnight-run'); // Default for now
        }
    },

    updateNavUI(hash) {
        const bottomNav = $('bottom-nav');
        // Show nav only on main screens
        if (['home', 'search', 'playlist'].includes(hash)) {
            bottomNav.style.display = 'flex';
            
            // Update active state
            $$('#bottom-nav a').forEach(a => {
                if (a.getAttribute('href') === `#${hash}`) {
                    a.classList.add('active');
                } else {
                    a.classList.remove('active');
                }
            });
        } else {
            bottomNav.style.display = 'none';
        }
    },

    updateMiniPlayerVisibility(hash) {
        const miniPlayer = $('mini-player');
        // Hide mini player on splash, login, signup, and now-playing
        if (['splash', 'login', 'signup', 'now-playing', 'lyrics', 'equalizer'].includes(hash) || state.queue.length === 0) {
            miniPlayer.classList.remove('visible');
        } else {
            miniPlayer.classList.add('visible');
        }
    }
};


// ============================================================================
// 4. AUTHENTICATION
// ============================================================================

const Auth = {
    init() {
        $('login-form').addEventListener('submit', this.handleLogin.bind(this));
        $('signup-form').addEventListener('submit', this.handleSignup.bind(this));
    },

    checkAuth() {
        const user = localStorage.getItem('mumbattan_user');
        if (user) {
            state.currentUser = JSON.parse(user);
            return true;
        }
        return false;
    },

    handleLogin(e) {
        e.preventDefault();
        const email = $('login-email').value;
        const pass = $('login-password').value;
        
        // Mock auth logic
        if (email && pass) {
            const user = { name: email.split('@')[0], email };
            localStorage.setItem('mumbattan_user', JSON.stringify(user));
            state.currentUser = user;
            showToast('Jacked in successfully.');
            window.location.hash = '#home';
        }
    },

    handleSignup(e) {
        e.preventDefault();
        const name = $('signup-name').value;
        const email = $('signup-email').value;
        const pass = $('signup-password').value;
        
        if (name && email && pass) {
            const user = { name, email };
            localStorage.setItem('mumbattan_user', JSON.stringify(user));
            state.currentUser = user;
            showToast('Welcome to the noise.');
            window.location.hash = '#home';
        }
    },

    logout() {
        localStorage.removeItem('mumbattan_user');
        state.currentUser = null;
        AudioEngine.pause(); // stop music
        window.location.hash = '#login';
        showToast('Disconnected.');
    }
};


// ============================================================================
// 5. AUDIO ENGINE (Web Audio API)
// ============================================================================

const AudioEngine = {
    audio: new Audio(),
    context: null,
    sourceNode: null,
    eqNodes: [],
    
    init() {
        this.audio.crossOrigin = "anonymous";
        
        // Audio Event Listeners
        this.audio.addEventListener('timeupdate', () => UI.updateProgress());
        this.audio.addEventListener('ended', () => this.next());
        this.audio.addEventListener('play', () => {
            state.isPlaying = true;
            UI.updatePlayPauseUI();
        });
        this.audio.addEventListener('pause', () => {
            state.isPlaying = false;
            UI.updatePlayPauseUI();
        });

        // Initialize Web Audio API on first user interaction (browser policy)
        const initWebAudio = () => {
            if (!this.context) {
                const AudioContext = window.AudioContext || window.webkitAudioContext;
                this.context = new AudioContext();
                this.sourceNode = this.context.createMediaElementSource(this.audio);
                
                // Create EQ Nodes (60Hz, 230Hz, 910Hz, 3.6kHz, 14kHz)
                const frequencies = [60, 230, 910, 3600, 14000];
                this.eqNodes = frequencies.map(freq => {
                    const filter = this.context.createBiquadFilter();
                    filter.type = 'peaking';
                    filter.frequency.value = freq;
                    filter.Q.value = 1;
                    filter.gain.value = 0;
                    return filter;
                });

                // Connect nodes: Source -> EQ1 -> EQ2... -> Destination
                this.sourceNode.connect(this.eqNodes[0]);
                for (let i = 0; i < this.eqNodes.length - 1; i++) {
                    this.eqNodes[i].connect(this.eqNodes[i + 1]);
                }
                this.eqNodes[this.eqNodes.length - 1].connect(this.context.destination);
            }
            document.removeEventListener('click', initWebAudio);
        };
        document.addEventListener('click', initWebAudio);
    },

    playTrack(trackId) {
        const track = MUSIC_LIBRARY.find(t => t.id === trackId);
        if (!track) return;

        this.audio.src = track.url;
        this.audio.play()
            .then(() => {
                if (this.context && this.context.state === 'suspended') {
                    this.context.resume();
                }
            })
            .catch(e => console.error("Audio playback failed:", e));
            
        UI.renderNowPlaying(track);
        UI.renderMiniPlayer(track);
        Router.updateMiniPlayerVisibility(state.currentScreen);
        
        // Update MediaSession API for OS integration
        if ('mediaSession' in navigator) {
            navigator.mediaSession.metadata = new MediaMetadata({
                title: track.title,
                artist: track.artist,
                album: 'Mumbattan Collection',
                artwork: [{ src: track.cover, sizes: '300x300', type: 'image/jpeg' }]
            });
        }
    },

    play() {
        if (state.queue.length === 0) return;
        this.audio.play();
    },

    pause() {
        this.audio.pause();
    },

    toggle() {
        if (this.audio.paused) this.play();
        else this.pause();
    },

    next() {
        if (state.queue.length === 0) return;
        state.queueIndex++;
        if (state.queueIndex >= state.queue.length) {
            if (state.repeatMode === 1) state.queueIndex = 0; // Repeat all
            else { state.queueIndex = 0; this.pause(); return; } // Stop at end
        }
        this.playTrack(state.queue[state.queueIndex].id);
    },

    prev() {
        if (state.queue.length === 0) return;
        if (this.audio.currentTime > 3) {
            this.audio.currentTime = 0; // Restart if playing for a bit
            return;
        }
        state.queueIndex--;
        if (state.queueIndex < 0) state.queueIndex = state.queue.length - 1;
        this.playTrack(state.queue[state.queueIndex].id);
    },

    seek(percent) {
        if (!this.audio.duration) return;
        this.audio.currentTime = (percent / 100) * this.audio.duration;
    },

    setEQ(bandIndex, value) {
        if (!this.context || !this.eqNodes.length) return;
        this.eqNodes[bandIndex].gain.value = value;
        state.eqBands[bandIndex] = value;
    }
};


// ============================================================================
// 6. UI UPDATER
// ============================================================================

const UI = {
    init() {
        this.setupEventListeners();
    },

    setupEventListeners() {
        // Now Playing Controls
        $('np-play-btn').addEventListener('click', () => AudioEngine.toggle());
        $('np-next-btn').addEventListener('click', () => AudioEngine.next());
        $('np-prev-btn').addEventListener('click', () => AudioEngine.prev());
        
        // Mini Player Controls
        $('mini-play-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            AudioEngine.toggle();
        });
        $('mini-next-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            AudioEngine.next();
        });

        // Progress Bar (Seek)
        const progressSlider = $('np-progress');
        progressSlider.addEventListener('input', (e) => {
            if (AudioEngine.audio.duration) {
                $('np-time-current').textContent = formatTime((e.target.value / 100) * AudioEngine.audio.duration);
            }
        });
        progressSlider.addEventListener('change', (e) => {
            AudioEngine.seek(e.target.value);
        });

        // Search
        $('search-input').addEventListener('input', (e) => this.handleSearch(e.target.value));

        // Equalizer
        $$('.eq-slider').forEach(slider => {
            slider.addEventListener('input', (e) => {
                const band = parseInt(e.target.dataset.band);
                const val = parseInt(e.target.value);
                AudioEngine.setEQ(band, val);
                
                // Visual feedback on slider
                if(val !== 0) e.target.classList.add('active-slider');
                else e.target.classList.remove('active-slider');
            });
        });

        // EQ Presets
        $$('.eq-preset-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                // Update UI
                $$('.eq-preset-btn').forEach(b => {
                    b.classList.remove('active', 'border-brand-blue', 'bg-brand-blue/10', 'text-brand-blue');
                    b.classList.add('border-brand-gray', 'bg-brand-surface', 'text-brand-text/70');
                });
                e.target.classList.add('active', 'border-brand-blue', 'bg-brand-blue/10', 'text-brand-blue');
                e.target.classList.remove('border-brand-gray', 'bg-brand-surface', 'text-brand-text/70');

                // Apply Preset
                const preset = e.target.dataset.preset;
                let values = [0, 0, 0, 0, 0];
                if (preset === 'bass') values = [8, 5, 0, -2, -2];
                else if (preset === 'vocal') values = [-2, -1, 4, 6, 2];
                else if (preset === 'electronic') values = [6, 3, -2, 4, 5];

                $$('.eq-slider').forEach((slider, i) => {
                    slider.value = values[i];
                    AudioEngine.setEQ(i, values[i]);
                    if(values[i] !== 0) slider.classList.add('active-slider');
                    else slider.classList.remove('active-slider');
                });
            });
        });

        $('eq-reset-btn').addEventListener('click', () => {
            $$('.eq-preset-btn')[0].click(); // Click 'Flat' preset
        });
    },

    renderHome() {
        if (state.currentUser) {
            $('user-greeting').textContent = state.currentUser.name;
        }

        // Render Recent Grid
        const grid = $('recent-grid');
        grid.innerHTML = '';
        MUSIC_LIBRARY.slice(0, 4).forEach(track => {
            grid.innerHTML += `
                <div class="bg-brand-surface rounded-xl p-2 flex items-center gap-3 ink-outline hover:comic-shadow transition-shadow cursor-pointer group" onclick="app.player.playTrack('${track.id}')">
                    <img src="${track.cover}" alt="Cover" class="w-12 h-12 rounded bg-brand-dark object-cover group-hover:scale-105 transition-transform">
                    <div class="overflow-hidden pr-2">
                        <h4 class="font-headline font-bold text-sm text-brand-text truncate group-hover:text-brand-pink transition-colors">${track.title}</h4>
                        <p class="font-body text-[10px] text-brand-text/50 truncate">${track.artist}</p>
                    </div>
                </div>
            `;
        });
    },

    renderPlaylist(playlistId) {
        const pl = PLAYLISTS[playlistId];
        if (!pl) return;

        const container = $('playlist-tracks');
        container.innerHTML = '';

        pl.tracks.forEach((trackId, index) => {
            const track = MUSIC_LIBRARY.find(t => t.id === trackId);
            const isPlaying = state.queue[state.queueIndex]?.id === trackId;
            
            container.innerHTML += `
                <div class="flex items-center gap-4 p-3 rounded-xl hover:bg-brand-surface/50 transition-colors group cursor-pointer ${isPlaying ? 'bg-brand-surface border border-brand-pink/30' : ''}" onclick="app.player.playTrackFromList('${playlistId}', ${index})">
                    <span class="font-label text-xs font-bold text-brand-text/30 w-4 text-center group-hover:hidden">${index + 1}</span>
                    <span class="material-symbols-outlined text-brand-pink hidden group-hover:block w-4 text-[20px] ml-[-2px]">play_arrow</span>
                    
                    <img src="${track.cover}" class="w-12 h-12 rounded bg-brand-dark object-cover ink-outline">
                    
                    <div class="flex-1 min-w-0">
                        <h4 class="font-headline font-bold text-sm text-brand-text truncate ${isPlaying ? 'text-brand-pink' : ''}">${track.title}</h4>
                        <p class="font-body text-xs text-brand-text/50 truncate">${track.artist}</p>
                    </div>
                    
                    <button class="text-brand-text/30 hover:text-brand-blue opacity-0 group-hover:opacity-100 transition-all">
                        <span class="material-symbols-outlined text-[20px]">more_vert</span>
                    </button>
                </div>
            `;
        });
    },

    renderNowPlaying(track) {
        $('np-cover').src = track.cover;
        $('np-title').textContent = track.title;
        $('np-artist').textContent = track.artist;
        $('np-bg').style.backgroundImage = `url(${track.cover})`;
        $('np-time-total').textContent = formatTime(track.duration);
        
        // Lyrics sync
        $('lyrics-title').textContent = track.title;
        $('lyrics-artist').textContent = track.artist;
    },

    renderMiniPlayer(track) {
        $('mini-cover').src = track.cover;
        $('mini-title').textContent = track.title;
        $('mini-artist').textContent = track.artist;
    },

    updatePlayPauseUI() {
        const npIcon = $('np-play-btn').querySelector('span');
        const miniIcon = $('mini-play-btn').querySelector('span');
        const lyricsIcon = $('lyrics-play-btn').querySelector('span');
        const waveform = $('mini-waveform');
        const record = $('np-record');

        if (state.isPlaying) {
            npIcon.textContent = 'pause';
            miniIcon.textContent = 'pause';
            lyricsIcon.textContent = 'pause';
            waveform.classList.remove('opacity-0');
            $$('.waveform-bar').forEach(b => b.classList.add('playing'));
            record.classList.add('animate-[spin_4s_linear_infinite]');
        } else {
            npIcon.textContent = 'play_arrow';
            miniIcon.textContent = 'play_arrow';
            lyricsIcon.textContent = 'play_arrow';
            waveform.classList.add('opacity-0');
            $$('.waveform-bar').forEach(b => b.classList.remove('playing'));
            record.classList.remove('animate-[spin_4s_linear_infinite]');
        }
    },

    updateProgress() {
        if (!AudioEngine.audio.duration) return;
        
        const percent = (AudioEngine.audio.currentTime / AudioEngine.audio.duration) * 100;
        
        // Update Now Playing
        $('np-progress').value = percent;
        $('np-time-current').textContent = formatTime(AudioEngine.audio.currentTime);
        
        // Update Mini Player
        $('mini-progress-bar').style.width = `${percent}%`;

        // Update Lyrics (Mock sync)
        if (state.currentScreen === 'lyrics') {
            const container = $('lyrics-container');
            // Mock scrolling effect based on progress
            const offset = -Math.floor(percent) * 2;
            container.style.transform = `translateY(${offset}px)`;
        }
    },

    handleSearch(query) {
        query = query.toLowerCase().trim();
        const resultsDiv = $('search-results');
        const resultsList = $('search-results-list');
        const exploreDiv = $('search-explore');

        if (!query) {
            resultsDiv.classList.add('hidden');
            exploreDiv.classList.remove('hidden');
            return;
        }

        const results = MUSIC_LIBRARY.filter(t => 
            t.title.toLowerCase().includes(query) || 
            t.artist.toLowerCase().includes(query) ||
            t.genre.toLowerCase().includes(query)
        );

        exploreDiv.classList.add('hidden');
        resultsDiv.classList.remove('hidden');
        resultsList.innerHTML = '';

        if (results.length === 0) {
            resultsList.innerHTML = `<p class="font-body text-sm text-brand-text/50 text-center py-4">No drops found for "${query}"</p>`;
            return;
        }

        results.forEach(track => {
            resultsList.innerHTML += `
                <div class="bg-brand-surface rounded-xl p-3 flex items-center gap-3 ink-outline cursor-pointer group" onclick="app.player.playTrack('${track.id}')">
                    <img src="${track.cover}" class="w-12 h-12 rounded object-cover">
                    <div class="flex-1">
                        <h4 class="font-headline font-bold text-sm text-brand-text group-hover:text-brand-blue transition-colors">${track.title}</h4>
                        <p class="font-body text-xs text-brand-text/50">${track.artist}</p>
                    </div>
                </div>
            `;
        });
    }
};


// ============================================================================
// 7. PUBLIC API (Export to window for HTML onclick handlers)
// ============================================================================

window.app = {
    auth: Auth,
    player: {
        playTrack: (id) => {
            // Create a temporary queue with just this track
            const trackIndex = MUSIC_LIBRARY.findIndex(t => t.id === id);
            if(trackIndex > -1) {
                state.queue = [MUSIC_LIBRARY[trackIndex]];
                state.queueIndex = 0;
                AudioEngine.playTrack(id);
            }
        },
        playPlaylist: (plId) => {
            const pl = PLAYLISTS[plId] || PLAYLISTS['all'];
            state.queue = pl.tracks.map(id => MUSIC_LIBRARY.find(t => t.id === id));
            state.queueIndex = 0;
            
            showToast(`Playing: ${pl.name}`);
            
            if (state.queue.length > 0) {
                AudioEngine.playTrack(state.queue[0].id);
                // Switch to now playing screen slightly after start
                setTimeout(() => window.location.hash = '#now-playing', 300);
            }
        },
        playTrackFromList: (plId, index) => {
            const pl = PLAYLISTS[plId];
            state.queue = pl.tracks.map(id => MUSIC_LIBRARY.find(t => t.id === id));
            state.queueIndex = index;
            AudioEngine.playTrack(state.queue[index].id);
            
            // Re-render playlist to show active state
            UI.renderPlaylist(plId);
        }
    }
};


// ============================================================================
// 8. BOOTSTRAP
// ============================================================================

document.addEventListener('DOMContentLoaded', () => {
    Router.init();
    Auth.init();
    AudioEngine.init();
    UI.init();
    
    // Add media session hook for keyboard media keys
    if ('mediaSession' in navigator) {
        navigator.mediaSession.setActionHandler('play', () => AudioEngine.play());
        navigator.mediaSession.setActionHandler('pause', () => AudioEngine.pause());
        navigator.mediaSession.setActionHandler('previoustrack', () => AudioEngine.prev());
        navigator.mediaSession.setActionHandler('nexttrack', () => AudioEngine.next());
    }
});
