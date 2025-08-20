// Enhanced editor with syntax highlighting and templates
class EnhancedEditor {
    constructor() {
        this.currentUser = null;
        this.currentProject = null;
        this.templates = this.getGameTemplates();
        this.init();
    }

    async init() {
        // Check if user is logged in
        await this.checkAuth();
        
        // Initialize editor elements
        this.htmlEditor = document.getElementById('html-code');
        this.cssEditor = document.getElementById('css-code');
        this.jsEditor = document.getElementById('js-code');
        this.previewBtn = document.getElementById('preview-btn');
        this.saveBtn = document.getElementById('save-btn');
        this.gamePreview = document.getElementById('game-preview');
        this.templateSelect = document.getElementById('template-select');
        this.publishBtn = document.getElementById('publish-btn');
        
        // Add syntax highlighting
        this.addSyntaxHighlighting();
        
        // Setup event listeners
        this.setupEventListeners();
        
        // Load project if editing existing one
        this.loadProject();
        
        // Setup templates dropdown
        this.setupTemplates();
    }

    async checkAuth() {
        try {
            const response = await fetch('/api/me');
            if (response.ok) {
                this.currentUser = await response.json();
                this.updateUIForLoggedInUser();
            } else {
                this.updateUIForGuestUser();
            }
        } catch (error) {
            console.error('Auth check failed:', error);
            this.updateUIForGuestUser();
        }
    }

    updateUIForLoggedInUser() {
        // Show publish button and user info
        if (this.publishBtn) {
            this.publishBtn.style.display = 'inline-block';
        }
        
        // Update save button text
        if (this.saveBtn) {
            this.saveBtn.textContent = 'Save to Cloud';
        }
    }

    updateUIForGuestUser() {
        // Hide publish button
        if (this.publishBtn) {
            this.publishBtn.style.display = 'none';
        }
        
        // Update save button text
        if (this.saveBtn) {
            this.saveBtn.textContent = 'Save Locally';
        }
    }

    addSyntaxHighlighting() {
        // Add basic syntax highlighting classes
        [this.htmlEditor, this.cssEditor, this.jsEditor].forEach(editor => {
            if (editor) {
                editor.classList.add('code-editor');
                editor.addEventListener('input', () => this.highlightSyntax(editor));
                editor.addEventListener('keydown', (e) => this.handleKeyDown(e));
            }
        });
    }

    highlightSyntax(editor) {
        // Basic syntax highlighting (in a real app, you'd use a library like CodeMirror or Monaco)
        // This is a simplified version for demonstration
        const value = editor.value;
        const type = editor.id.split('-')[0]; // html, css, or js
        
        // Add line numbers and basic highlighting
        this.updateLineNumbers(editor);
    }

    updateLineNumbers(editor) {
        // Line numbers disabled - do nothing
        return;
    }

    handleKeyDown(e) {
        // Add tab support
        if (e.key === 'Tab') {
            e.preventDefault();
            const start = e.target.selectionStart;
            const end = e.target.selectionEnd;
            const value = e.target.value;
            
            e.target.value = value.substring(0, start) + '    ' + value.substring(end);
            e.target.selectionStart = e.target.selectionEnd = start + 4;
        }
        
        // Auto-close brackets and quotes
        const pairs = {
            '(': ')',
            '[': ']',
            '{': '}',
            '"': '"',
            "'": "'"
        };
        
        if (pairs[e.key]) {
            const start = e.target.selectionStart;
            const end = e.target.selectionEnd;
            const value = e.target.value;
            
            if (start === end) {
                e.preventDefault();
                e.target.value = value.substring(0, start) + e.key + pairs[e.key] + value.substring(end);
                e.target.selectionStart = e.target.selectionEnd = start + 1;
            }
        }
    }

    setupEventListeners() {
        // Preview button
        if (this.previewBtn) {
            this.previewBtn.addEventListener('click', () => this.updatePreview());
        }

        // Save button
        if (this.saveBtn) {
            this.saveBtn.addEventListener('click', () => this.saveProject());
        }

        // Publish button
        if (this.publishBtn) {
            this.publishBtn.addEventListener('click', () => this.publishGame());
        }

        // Auto-save every 30 seconds
        setInterval(() => this.autoSave(), 30000);

        // Track changes
        [this.htmlEditor, this.cssEditor, this.jsEditor].forEach(editor => {
            if (editor) {
                editor.addEventListener('input', () => {
                    this.markAsModified();
                });
            }
        });
    }

    setupTemplates() {
        if (!this.templateSelect) return;
        
        // Populate template dropdown
        this.templateSelect.innerHTML = '<option value="">Choose a template...</option>';
        
        Object.keys(this.templates).forEach(templateName => {
            const option = document.createElement('option');
            option.value = templateName;
            option.textContent = this.templates[templateName].name;
            this.templateSelect.appendChild(option);
        });

        // Handle template selection
        this.templateSelect.addEventListener('change', (e) => {
            if (e.target.value) {
                this.loadTemplate(e.target.value);
            }
        });
    }

    loadTemplate(templateName) {
        const template = this.templates[templateName];
        if (!template) return;

        if (confirm('Loading a template will replace your current code. Continue?')) {
            this.htmlEditor.value = template.html;
            this.cssEditor.value = template.css;
            this.jsEditor.value = template.js;
            
            // Update syntax highlighting
            this.highlightSyntax(this.htmlEditor);
            this.highlightSyntax(this.cssEditor);
            this.highlightSyntax(this.jsEditor);
            
            // Update preview
            this.updatePreview();
            
            this.markAsModified();
        }
    }

    loadProject() {
        const urlParams = new URLSearchParams(window.location.search);
        const isNewProject = urlParams.get('new') === 'true';
        const projectId = urlParams.get('project');

        if (isNewProject) {
            // Clear any saved code for a fresh start
            this.clearEditors();
        } else if (projectId) {
            // Load specific project (for cloud projects)
            this.loadCloudProject(projectId);
        } else {
            // Load from localStorage
            this.loadLocalProject();
        }
    }

    clearEditors() {
        if (this.htmlEditor) this.htmlEditor.value = '';
        if (this.cssEditor) this.cssEditor.value = '';
        if (this.jsEditor) this.jsEditor.value = '';
    }

    loadLocalProject() {
        if (this.htmlEditor) {
            this.htmlEditor.value = localStorage.getItem('html-code') || '';
        }
        if (this.cssEditor) {
            this.cssEditor.value = localStorage.getItem('css-code') || '';
        }
        if (this.jsEditor) {
            this.jsEditor.value = localStorage.getItem('js-code') || '';
        }
    }

    async loadCloudProject(projectId) {
        try {
            const response = await fetch(`/api/games/${projectId}`);
            if (response.ok) {
                const project = await response.json();
                this.currentProject = project;
                
                if (this.htmlEditor) this.htmlEditor.value = project.html || '';
                if (this.cssEditor) this.cssEditor.value = project.css || '';
                if (this.jsEditor) this.jsEditor.value = project.js || '';
                
                this.updatePreview();
            }
        } catch (error) {
            console.error('Failed to load cloud project:', error);
        }
    }

    updatePreview() {
        if (!this.gamePreview) return;

        const html = this.htmlEditor ? this.htmlEditor.value : '';
        const css = this.cssEditor ? `<style>${this.cssEditor.value}</style>` : '';
        const js = this.jsEditor ? `<script>${this.jsEditor.value}<\/script>` : '';
        
        const previewDoc = `
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                ${css}
            </head>
            <body>
                ${html}
                ${js}
            </body>
            </html>
        `;
        
        const iframeDoc = this.gamePreview.contentDocument || this.gamePreview.contentWindow.document;
        iframeDoc.open();
        iframeDoc.write(previewDoc);
        iframeDoc.close();
    }

    async saveProject() {
        if (this.currentUser) {
            await this.saveToCloud();
        } else {
            this.saveLocally();
        }
    }

    saveLocally() {
        const projectName = prompt('Enter a name for your project:', 'My Project');
        if (!projectName) return;
        
        const project = {
            id: Date.now(),
            name: projectName,
            html: this.htmlEditor ? this.htmlEditor.value : '',
            css: this.cssEditor ? this.cssEditor.value : '',
            js: this.jsEditor ? this.jsEditor.value : '',
            timestamp: new Date().toISOString()
        };
        
        let projects = JSON.parse(localStorage.getItem('projects') || '[]');
        projects.push(project);
        localStorage.setItem('projects', JSON.stringify(projects));
        
        // Also save current code
        localStorage.setItem('html-code', project.html);
        localStorage.setItem('css-code', project.css);
        localStorage.setItem('js-code', project.js);
        
        this.showMessage(`Project "${projectName}" saved locally!`, 'success');
    }

    async saveToCloud() {
        const title = prompt('Enter a title for your game:', this.currentProject?.title || 'My Game');
        if (!title) return;
        
        const description = prompt('Enter a description:', this.currentProject?.description || '');
        
        const gameData = {
            title,
            description,
            html: this.htmlEditor ? this.htmlEditor.value : '',
            css: this.cssEditor ? this.cssEditor.value : '',
            js: this.jsEditor ? this.jsEditor.value : '',
            tags: []
        };

        try {
            const url = this.currentProject ? `/api/games/${this.currentProject.id}` : '/api/games';
            const method = this.currentProject ? 'PUT' : 'POST';
            
            const response = await fetch(url, {
                method,
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(gameData)
            });

            if (response.ok) {
                const result = await response.json();
                this.currentProject = result.game;
                this.showMessage('Game saved to cloud!', 'success');
            } else {
                const error = await response.json();
                this.showMessage(error.error || 'Failed to save game', 'error');
            }
        } catch (error) {
            this.showMessage('Network error. Please try again.', 'error');
        }
    }

    async publishGame() {
        if (!this.currentUser) {
            this.showMessage('Please log in to publish games', 'error');
            return;
        }

        if (!this.currentProject) {
            this.showMessage('Please save your game first', 'error');
            return;
        }

        try {
            const response = await fetch(`/api/games/${this.currentProject.id}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ published: true })
            });

            if (response.ok) {
                this.showMessage('Game published successfully!', 'success');
            } else {
                const error = await response.json();
                this.showMessage(error.error || 'Failed to publish game', 'error');
            }
        } catch (error) {
            this.showMessage('Network error. Please try again.', 'error');
        }
    }

    autoSave() {
        if (this.htmlEditor && this.cssEditor && this.jsEditor) {
            localStorage.setItem('html-code', this.htmlEditor.value);
            localStorage.setItem('css-code', this.cssEditor.value);
            localStorage.setItem('js-code', this.jsEditor.value);
        }
    }

    markAsModified() {
        // Visual indicator that project has unsaved changes
        document.title = document.title.includes('*') ? document.title : document.title + ' *';
    }

    showMessage(message, type = 'info') {
        // Create or update message display
        let messageDiv = document.getElementById('editor-message');
        if (!messageDiv) {
            messageDiv = document.createElement('div');
            messageDiv.id = 'editor-message';
            messageDiv.style.cssText = `
                position: fixed;
                top: 20px;
                right: 20px;
                padding: 15px 20px;
                border-radius: 5px;
                color: white;
                font-weight: bold;
                z-index: 1000;
                opacity: 0;
                transition: opacity 0.3s;
            `;
            document.body.appendChild(messageDiv);
        }

        messageDiv.textContent = message;
        messageDiv.className = `message-${type}`;
        
        // Set background color based on type
        const colors = {
            success: '#4CAF50',
            error: '#f44336',
            info: '#2196F3'
        };
        messageDiv.style.backgroundColor = colors[type] || colors.info;
        
        // Show message
        messageDiv.style.opacity = '1';
        
        // Hide after 3 seconds
        setTimeout(() => {
            messageDiv.style.opacity = '0';
        }, 3000);
    }

    getGameTemplates() {
        return {
            'simple-clicker': {
                name: 'Simple Clicker Game',
                html: `<div class="game-container">
    <h1>Cookie Clicker</h1>
    <div class="score">Cookies: <span id="score">0</span></div>
    <button id="cookie" class="cookie-btn">🍪</button>
    <div class="upgrades">
        <button id="upgrade1" class="upgrade-btn">Auto Clicker (Cost: 10)</button>
    </div>
</div>`,
                css: `body {
    font-family: Arial, sans-serif;
    text-align: center;
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    margin: 0;
    padding: 20px;
    min-height: 100vh;
}

.game-container {
    max-width: 600px;
    margin: 0 auto;
    background: white;
    padding: 30px;
    border-radius: 15px;
    box-shadow: 0 10px 30px rgba(0,0,0,0.3);
}

.score {
    font-size: 24px;
    margin: 20px 0;
    color: #333;
}

.cookie-btn {
    font-size: 80px;
    background: none;
    border: none;
    cursor: pointer;
    transition: transform 0.1s;
    margin: 20px;
}

.cookie-btn:hover {
    transform: scale(1.1);
}

.cookie-btn:active {
    transform: scale(0.95);
}

.upgrades {
    margin-top: 30px;
}

.upgrade-btn {
    padding: 10px 20px;
    font-size: 16px;
    background: #4CAF50;
    color: white;
    border: none;
    border-radius: 5px;
    cursor: pointer;
    margin: 5px;
}

.upgrade-btn:hover {
    background: #45a049;
}

.upgrade-btn:disabled {
    background: #ccc;
    cursor: not-allowed;
}`,
                js: `let score = 0;
let autoClickerCount = 0;
let autoClickerCost = 10;

const scoreElement = document.getElementById('score');
const cookieBtn = document.getElementById('cookie');
const upgrade1Btn = document.getElementById('upgrade1');

function updateScore() {
    scoreElement.textContent = score;
    upgrade1Btn.disabled = score < autoClickerCost;
    upgrade1Btn.textContent = \`Auto Clicker (Cost: \${autoClickerCost})\`;
}

cookieBtn.addEventListener('click', () => {
    score++;
    updateScore();
});

upgrade1Btn.addEventListener('click', () => {
    if (score >= autoClickerCost) {
        score -= autoClickerCost;
        autoClickerCount++;
        autoClickerCost = Math.floor(autoClickerCost * 1.5);
        updateScore();
    }
});

// Auto clicker functionality
setInterval(() => {
    score += autoClickerCount;
    updateScore();
}, 1000);

updateScore();`
            },
            'platformer': {
                name: 'Simple Platformer',
                html: `<div class="game-container">
    <canvas id="gameCanvas" width="800" height="400"></canvas>
    <div class="controls">
        <p>Use ARROW KEYS to move and SPACE to jump!</p>
        <p>Score: <span id="score">0</span></p>
    </div>
</div>`,
                css: `body {
    margin: 0;
    padding: 20px;
    background: #87CEEB;
    font-family: Arial, sans-serif;
    display: flex;
    flex-direction: column;
    align-items: center;
    min-height: 100vh;
}

.game-container {
    text-align: center;
}

#gameCanvas {
    border: 3px solid #333;
    background: linear-gradient(to bottom, #87CEEB 0%, #98FB98 100%);
    display: block;
    margin: 0 auto;
}

.controls {
    margin-top: 20px;
    font-size: 18px;
    color: #333;
}`,
                js: `const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreElement = document.getElementById('score');

// Game state
const game = {
    score: 0,
    keys: {}
};

// Player object
const player = {
    x: 50,
    y: 300,
    width: 30,
    height: 30,
    velocityX: 0,
    velocityY: 0,
    speed: 5,
    jumpPower: 15,
    onGround: false,
    color: '#FF6B6B'
};

// Platforms
const platforms = [
    { x: 0, y: 370, width: 800, height: 30 },
    { x: 200, y: 300, width: 100, height: 20 },
    { x: 400, y: 250, width: 100, height: 20 },
    { x: 600, y: 200, width: 100, height: 20 }
];

// Collectibles
const coins = [
    { x: 220, y: 270, width: 20, height: 20, collected: false },
    { x: 420, y: 220, width: 20, height: 20, collected: false },
    { x: 620, y: 170, width: 20, height: 20, collected: false }
];

// Input handling
document.addEventListener('keydown', (e) => {
    game.keys[e.code] = true;
});

document.addEventListener('keyup', (e) => {
    game.keys[e.code] = false;
});

function update() {
    // Player movement
    if (game.keys['ArrowLeft']) {
        player.velocityX = -player.speed;
    } else if (game.keys['ArrowRight']) {
        player.velocityX = player.speed;
    } else {
        player.velocityX = 0;
    }
    
    // Jumping
    if (game.keys['Space'] && player.onGround) {
        player.velocityY = -player.jumpPower;
        player.onGround = false;
    }
    
    // Apply gravity
    player.velocityY += 0.8;
    
    // Update position
    player.x += player.velocityX;
    player.y += player.velocityY;
    
    // Platform collision
    player.onGround = false;
    platforms.forEach(platform => {
        if (player.x < platform.x + platform.width &&
            player.x + player.width > platform.x &&
            player.y < platform.y + platform.height &&
            player.y + player.height > platform.y) {
            
            if (player.velocityY > 0) { // Falling
                player.y = platform.y - player.height;
                player.velocityY = 0;
                player.onGround = true;
            }
        }
    });
    
    // Coin collection
    coins.forEach(coin => {
        if (!coin.collected &&
            player.x < coin.x + coin.width &&
            player.x + player.width > coin.x &&
            player.y < coin.y + coin.height &&
            player.y + player.height > coin.y) {
            
            coin.collected = true;
            game.score += 10;
            scoreElement.textContent = game.score;
        }
    });
    
    // Keep player in bounds
    if (player.x < 0) player.x = 0;
    if (player.x + player.width > canvas.width) player.x = canvas.width - player.width;
    if (player.y > canvas.height) {
        // Reset player position
        player.x = 50;
        player.y = 300;
        player.velocityY = 0;
    }
}

function draw() {
    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Draw platforms
    ctx.fillStyle = '#8B4513';
    platforms.forEach(platform => {
        ctx.fillRect(platform.x, platform.y, platform.width, platform.height);
    });
    
    // Draw coins
    ctx.fillStyle = '#FFD700';
    coins.forEach(coin => {
        if (!coin.collected) {
            ctx.fillRect(coin.x, coin.y, coin.width, coin.height);
        }
    });
    
    // Draw player
    ctx.fillStyle = player.color;
    ctx.fillRect(player.x, player.y, player.width, player.height);
}

function gameLoop() {
    update();
    draw();
    requestAnimationFrame(gameLoop);
}

// Start the game
gameLoop();`
            },
            'puzzle': {
                name: 'Memory Card Game',
                html: `<div class="game-container">
    <h1>🧠 Memory Master</h1>
    <div class="game-stats">
        <div class="stat-item">
            <span class="stat-label">Score</span>
            <span id="score" class="stat-value">0</span>
        </div>
        <div class="stat-item">
            <span class="stat-label">Moves</span>
            <span id="moves" class="stat-value">0</span>
        </div>
        <div class="stat-item">
            <span class="stat-label">Time</span>
            <span id="timer" class="stat-value">0:00</span>
        </div>
    </div>
    
    <div class="difficulty-selector">
        <label>Difficulty:</label>
        <select id="difficulty">
            <option value="easy">Easy (4x3)</option>
            <option value="medium" selected>Medium (4x4)</option>
            <option value="hard">Hard (6x4)</option>
        </select>
    </div>
    
    <div class="game-controls">
        <button id="resetBtn" class="btn-primary">🎮 New Game</button>
        <button id="hintBtn" class="btn-secondary">💡 Hint</button>
    </div>
    
    <div id="gameBoard" class="game-board"></div>
    
    <div id="winMessage" class="win-message hidden">
        <h2>🎉 Congratulations!</h2>
        <p>You completed the game!</p>
        <div class="final-stats">
            <span>Moves: <span id="finalMoves"></span></span>
            <span>Time: <span id="finalTime"></span></span>
            <span>Score: <span id="finalScore"></span></span>
        </div>
        <button id="playAgainBtn" class="btn-primary">Play Again</button>
    </div>
</div>`,
                css: `body {
    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
    text-align: center;
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    margin: 0;
    padding: 20px;
    min-height: 100vh;
    color: #333;
}

.game-container {
    max-width: 800px;
    margin: 0 auto;
    background: rgba(255, 255, 255, 0.95);
    padding: 30px;
    border-radius: 20px;
    box-shadow: 0 15px 35px rgba(0,0,0,0.2);
    backdrop-filter: blur(10px);
}

h1 {
    color: #4a5568;
    margin-bottom: 30px;
    font-size: 2.5em;
    text-shadow: 2px 2px 4px rgba(0,0,0,0.1);
}

.game-stats {
    display: flex;
    justify-content: center;
    gap: 30px;
    margin: 20px 0;
    flex-wrap: wrap;
}

.stat-item {
    background: linear-gradient(145deg, #f0f0f0, #ffffff);
    padding: 15px 25px;
    border-radius: 15px;
    box-shadow: 0 4px 8px rgba(0,0,0,0.1);
    min-width: 80px;
}

.stat-label {
    display: block;
    font-size: 14px;
    color: #666;
    margin-bottom: 5px;
}

.stat-value {
    display: block;
    font-size: 24px;
    font-weight: bold;
    color: #4a5568;
}

.difficulty-selector {
    margin: 20px 0;
    font-size: 16px;
}

.difficulty-selector select {
    margin-left: 10px;
    padding: 8px 15px;
    border: 2px solid #ddd;
    border-radius: 8px;
    font-size: 16px;
    background: white;
}

.game-controls {
    margin: 25px 0;
    display: flex;
    justify-content: center;
    gap: 15px;
    flex-wrap: wrap;
}

.btn-primary, .btn-secondary {
    padding: 12px 24px;
    border: none;
    border-radius: 10px;
    font-size: 16px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.3s ease;
    box-shadow: 0 4px 8px rgba(0,0,0,0.1);
}

.btn-primary {
    background: linear-gradient(145deg, #4CAF50, #45a049);
    color: white;
}

.btn-secondary {
    background: linear-gradient(145deg, #ff9800, #f57c00);
    color: white;
}

.btn-primary:hover, .btn-secondary:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 12px rgba(0,0,0,0.2);
}

.game-board {
    display: grid;
    gap: 12px;
    max-width: 600px;
    margin: 30px auto;
    padding: 20px;
}

.card {
    aspect-ratio: 1;
    background: linear-gradient(145deg, #3498db, #2980b9);
    border: none;
    border-radius: 15px;
    font-size: 28px;
    cursor: pointer;
    transition: all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 6px 12px rgba(0,0,0,0.15);
    position: relative;
    overflow: hidden;
    min-height: 80px;
    min-width: 80px;
    color: transparent;
}

.card::before {
    content: '?';
    position: absolute;
    color: white;
    font-size: 24px;
    font-weight: bold;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
}

.card:hover {
    transform: scale(1.05) rotateZ(2deg);
    box-shadow: 0 8px 16px rgba(0,0,0,0.2);
}

.card.flipped {
    background: linear-gradient(145deg, #e74c3c, #c0392b);
    transform: rotateY(180deg) scale(1.1);
    animation: flip 0.6s ease-in-out;
}

.card.flipped::before {
    display: none;
}

.card.matched {
    background: linear-gradient(145deg, #2ecc71, #27ae60);
    cursor: default;
    animation: match 0.8s ease-in-out;
}

.card.matched:hover {
    transform: none;
}

.card.hint {
    animation: hint 1s ease-in-out;
    background: linear-gradient(145deg, #f39c12, #e67e22) !important;
}

@keyframes flip {
    0% { transform: rotateY(0deg) scale(1); }
    50% { transform: rotateY(90deg) scale(1.1); }
    100% { transform: rotateY(180deg) scale(1.1); }
}

@keyframes match {
    0% { transform: scale(1); }
    50% { transform: scale(1.2) rotateZ(5deg); }
    100% { transform: scale(1); }
}

@keyframes hint {
    0%, 100% { transform: scale(1); }
    25% { transform: scale(1.1) rotateZ(-3deg); }
    75% { transform: scale(1.1) rotateZ(3deg); }
}

.win-message {
    position: fixed;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    background: rgba(255, 255, 255, 0.98);
    padding: 40px;
    border-radius: 20px;
    box-shadow: 0 20px 40px rgba(0,0,0,0.3);
    backdrop-filter: blur(10px);
    z-index: 1000;
    text-align: center;
    min-width: 300px;
}

.win-message.hidden {
    display: none;
}

.final-stats {
    display: flex;
    justify-content: space-around;
    margin: 20px 0;
    font-weight: bold;
    color: #4a5568;
}

/* Responsive design */
@media (max-width: 768px) {
    .game-stats {
        gap: 15px;
    }
    
    .stat-item {
        padding: 10px 15px;
        min-width: 60px;
    }
    
    .card {
        font-size: 20px;
    }
    
    .game-board {
        gap: 8px;
        padding: 10px;
    }
}`,
                js: `class CardMatchGame {
    constructor() {
        this.board = document.getElementById('gameBoard');
        this.scoreElement = document.getElementById('score');
        this.movesElement = document.getElementById('moves');
        this.timerElement = document.getElementById('timer');
        this.resetBtn = document.getElementById('resetBtn');
        this.hintBtn = document.getElementById('hintBtn');
        this.difficultySelect = document.getElementById('difficulty');
        this.winMessage = document.getElementById('winMessage');
        this.playAgainBtn = document.getElementById('playAgainBtn');
        
        this.cards = [];
        this.flippedCards = [];
        this.matchedPairs = 0;
        this.moves = 0;
        this.score = 0;
        this.startTime = null;
        this.gameTimer = null;
        this.hintsUsed = 0;
        this.maxHints = 3;
        
        this.difficulties = {
            easy: { rows: 3, cols: 4, symbols: ['🎮', '🎯', '🎲', '🎪', '🎨', '🎭'] },
            medium: { rows: 4, cols: 4, symbols: ['🎮', '🎯', '🎲', '🎪', '🎨', '🎭', '🎸', '🎺'] },
            hard: { rows: 4, cols: 6, symbols: ['🎮', '🎯', '🎲', '🎪', '🎨', '🎭', '🎸', '🎺', '🎪', '🎨', '🎭', '🎸'] }
        };
        
        this.init();
    }
    
    init() {
        this.resetBtn.addEventListener('click', () => this.newGame());
        this.hintBtn.addEventListener('click', () => this.useHint());
        this.difficultySelect.addEventListener('change', () => this.newGame());
        this.playAgainBtn.addEventListener('click', () => {
            this.hideWinMessage();
            this.newGame();
        });
        this.newGame();
    }
    
    newGame() {
        this.cards = [];
        this.flippedCards = [];
        this.matchedPairs = 0;
        this.moves = 0;
        this.score = 0;
        this.startTime = Date.now();
        this.hintsUsed = 0;
        
        if (this.gameTimer) {
            clearInterval(this.gameTimer);
        }
        
        this.gameTimer = setInterval(() => this.updateTimer(), 1000);
        this.updateDisplay();
        this.createBoard();
        this.updateHintButton();
    }
    
    createBoard() {
        const difficulty = this.difficulties[this.difficultySelect.value];
        const totalCards = difficulty.rows * difficulty.cols;
        const pairsNeeded = totalCards / 2;
        
        this.board.style.gridTemplateColumns = \`repeat(\${difficulty.cols}, 1fr)\`;
        this.board.innerHTML = '';
        
        // Create pairs of cards
        const cardSymbols = [];
        for (let i = 0; i < pairsNeeded; i++) {
            const symbol = difficulty.symbols[i % difficulty.symbols.length];
            cardSymbols.push(symbol, symbol);
        }
        
        // Shuffle the cards
        for (let i = cardSymbols.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [cardSymbols[i], cardSymbols[j]] = [cardSymbols[j], cardSymbols[i]];
        }
        
        // Create card elements
        cardSymbols.forEach((symbol, index) => {
            const card = document.createElement('button');
            card.className = 'card';
            card.dataset.symbol = symbol;
            card.dataset.index = index;
            card.textContent = ''; // Start with empty content
            card.addEventListener('click', () => this.flipCard(card));
            
            this.board.appendChild(card);
            this.cards.push(card);
        });
    }
    
    flipCard(card) {
        if (card.classList.contains('flipped') || 
            card.classList.contains('matched') || 
            this.flippedCards.length >= 2) {
            return;
        }
        
        card.classList.add('flipped');
        card.textContent = card.dataset.symbol;
        this.flippedCards.push(card);
        
        if (this.flippedCards.length === 2) {
            this.moves++;
            this.updateDisplay();
            
            setTimeout(() => this.checkMatch(), 1000);
        }
    }
    
    checkMatch() {
        const [card1, card2] = this.flippedCards;
        
        if (card1.dataset.symbol === card2.dataset.symbol) {
            // Match found
            card1.classList.add('matched');
            card2.classList.add('matched');
            this.matchedPairs++;
            
            // Calculate score based on speed and efficiency
            const timeBonus = Math.max(0, 50 - Math.floor((Date.now() - this.startTime) / 1000));
            const moveBonus = Math.max(0, 20 - this.moves);
            this.score += 100 + timeBonus + moveBonus;
            
            if (this.matchedPairs === this.cards.length / 2) {
                setTimeout(() => this.gameWon(), 500);
            }
        } else {
            // No match
            card1.classList.remove('flipped');
            card2.classList.remove('flipped');
            card1.textContent = '';
            card2.textContent = '';
        }
        
        this.flippedCards = [];
        this.updateDisplay();
    }
    
    useHint() {
        if (this.hintsUsed >= this.maxHints) return;
        
        const unmatched = this.cards.filter(card => 
            !card.classList.contains('matched') && 
            !card.classList.contains('flipped')
        );
        
        if (unmatched.length < 2) return;
        
        // Find a matching pair
        for (let i = 0; i < unmatched.length; i++) {
            for (let j = i + 1; j < unmatched.length; j++) {
                if (unmatched[i].dataset.symbol === unmatched[j].dataset.symbol) {
                    unmatched[i].classList.add('hint');
                    unmatched[j].classList.add('hint');
                    
                    setTimeout(() => {
                        unmatched[i].classList.remove('hint');
                        unmatched[j].classList.remove('hint');
                    }, 2000);
                    
                    this.hintsUsed++;
                    this.score = Math.max(0, this.score - 50); // Penalty for using hint
                    this.updateDisplay();
                    this.updateHintButton();
                    return;
                }
            }
        }
    }
    
    updateHintButton() {
        const remaining = this.maxHints - this.hintsUsed;
        this.hintBtn.textContent = \`💡 Hint (\${remaining})\`;
        this.hintBtn.disabled = remaining === 0;
        this.hintBtn.style.opacity = remaining === 0 ? '0.5' : '1';
    }
    
    gameWon() {
        clearInterval(this.gameTimer);
        
        const finalTime = this.formatTime(Math.floor((Date.now() - this.startTime) / 1000));
        
        document.getElementById('finalMoves').textContent = this.moves;
        document.getElementById('finalTime').textContent = finalTime;
        document.getElementById('finalScore').textContent = this.score;
        
        this.showWinMessage();
    }
    
    showWinMessage() {
        this.winMessage.classList.remove('hidden');
    }
    
    hideWinMessage() {
        this.winMessage.classList.add('hidden');
    }
    
    updateTimer() {
        if (!this.startTime) return;
        const elapsed = Math.floor((Date.now() - this.startTime) / 1000);
        this.timerElement.textContent = this.formatTime(elapsed);
    }
    
    formatTime(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return \`\${mins}:\${secs.toString().padStart(2, '0')}\`;
    }
    
    updateDisplay() {
        this.scoreElement.textContent = this.score;
        this.movesElement.textContent = this.moves;
    }
}

// Start the enhanced game
new CardMatchGame();`
            }
        };
    }
}

// Initialize the enhanced editor when the page loads
document.addEventListener('DOMContentLoaded', () => {
    new EnhancedEditor();
});