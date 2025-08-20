// server.js - Enhanced backend server with authentication and game management

const express = require('express');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');
const multer = require('multer');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 8000;
const JWT_SECRET = 'your-secret-key-change-in-production';

// Middleware
app.use(express.static(path.join(__dirname, '.')));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + '-' + file.originalname);
    }
});
const upload = multer({ storage });

// Authentication middleware
const authenticateToken = (req, res, next) => {
    const token = req.cookies.token || req.headers.authorization?.split(' ')[1];
    
    if (!token) {
        return res.status(401).json({ error: 'Access denied. No token provided.' });
    }

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        next();
    } catch (error) {
        res.status(400).json({ error: 'Invalid token.' });
    }
};

// Routes
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

app.get('/views/create-game.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'create-game.html'));
});

app.get('/views/play-game.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'play-game.html'));
});

app.get('/views/projects.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'projects.html'));
});

app.get('/views/login.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'login.html'));
});

app.get('/views/register.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'register.html'));
});

// Authentication API
app.post('/api/register', async (req, res) => {
    try {
        const { username, email, password } = req.body;
        
        // Check if user already exists
        const existingUser = await db.findUserByEmail(email);
        if (existingUser) {
            return res.status(400).json({ error: 'User already exists' });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);
        
        // Create user
        const user = {
            id: Date.now().toString(),
            username,
            email,
            password: hashedPassword,
            createdAt: new Date().toISOString(),
            gamesCreated: 0,
            totalRating: 0
        };

        await db.addUser(user);

        // Generate token
        const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
        
        res.cookie('token', token, { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000 });
        res.json({ message: 'User registered successfully', user: { id: user.id, username: user.username, email: user.email } });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

app.post('/api/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        
        // Find user
        const user = await db.findUserByEmail(email);
        if (!user) {
            return res.status(400).json({ error: 'Invalid credentials' });
        }

        // Check password
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(400).json({ error: 'Invalid credentials' });
        }

        // Generate token
        const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
        
        res.cookie('token', token, { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000 });
        res.json({ message: 'Login successful', user: { id: user.id, username: user.username, email: user.email } });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

app.post('/api/logout', (req, res) => {
    res.clearCookie('token');
    res.json({ message: 'Logout successful' });
});

app.get('/api/me', authenticateToken, async (req, res) => {
    try {
        const user = await db.findUserById(req.user.id);
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }
        res.json({ id: user.id, username: user.username, email: user.email, gamesCreated: user.gamesCreated });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

// Games API
app.get('/api/games', async (req, res) => {
    try {
        const games = await db.getGames();
        
        // Add rating information to each game
        const gamesWithRatings = await Promise.all(games.map(async (game) => {
            const ratings = await db.getGameRatings(game.id);
            const avgRating = ratings.length > 0 
                ? ratings.reduce((sum, r) => sum + r.rating, 0) / ratings.length 
                : 0;
            
            return {
                ...game,
                averageRating: Math.round(avgRating * 10) / 10,
                totalRatings: ratings.length
            };
        }));
        
        res.json(gamesWithRatings);
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

app.post('/api/games', authenticateToken, async (req, res) => {
    try {
        const { title, description, html, css, js, tags } = req.body;
        
        const game = {
            id: Date.now().toString(),
            title,
            description,
            html,
            css,
            js,
            tags: tags || [],
            creatorId: req.user.id,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            published: true,
            plays: 0
        };

        await db.addGame(game);
        
        // Update user's game count
        const user = await db.findUserById(req.user.id);
        if (user) {
            user.gamesCreated = (user.gamesCreated || 0) + 1;
            // Update user in database (you'd need to implement updateUser method)
        }

        res.json({ message: 'Game created successfully', game });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

app.put('/api/games/:id', authenticateToken, async (req, res) => {
    try {
        const gameId = req.params.id;
        const updates = req.body;
        
        // Check if user owns the game
        const games = await db.getGames();
        const game = games.find(g => g.id === gameId);
        
        if (!game) {
            return res.status(404).json({ error: 'Game not found' });
        }
        
        if (game.creatorId !== req.user.id) {
            return res.status(403).json({ error: 'Not authorized to edit this game' });
        }

        updates.updatedAt = new Date().toISOString();
        const updatedGame = await db.updateGame(gameId, updates);
        
        res.json({ message: 'Game updated successfully', game: updatedGame });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

app.delete('/api/games/:id', authenticateToken, async (req, res) => {
    try {
        const gameId = req.params.id;
        
        // Check if user owns the game
        const games = await db.getGames();
        const game = games.find(g => g.id === gameId);
        
        if (!game) {
            return res.status(404).json({ error: 'Game not found' });
        }
        
        if (game.creatorId !== req.user.id) {
            return res.status(403).json({ error: 'Not authorized to delete this game' });
        }

        await db.deleteGame(gameId);
        res.json({ message: 'Game deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

// Rating API
app.post('/api/games/:id/rate', authenticateToken, async (req, res) => {
    try {
        const gameId = req.params.id;
        const { rating } = req.body;
        
        if (rating < 1 || rating > 5) {
            return res.status(400).json({ error: 'Rating must be between 1 and 5' });
        }

        const ratingObj = {
            id: Date.now().toString(),
            gameId,
            userId: req.user.id,
            rating,
            createdAt: new Date().toISOString()
        };

        await db.addRating(ratingObj);
        res.json({ message: 'Rating added successfully' });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

// Start the server
app.listen(PORT, () => {
    console.log(`Server is running at http://localhost:${PORT}`);
    console.log(`Server is also accessible at http://127.0.0.1:${PORT}`);
    console.log(`Server is also accessible at http://0.0.0.0:${PORT}`);
    
    // Get local IP address
    const os = require('os');
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name]) {
            if (iface.family === 'IPv4' && !iface.internal) {
                console.log(`Server is also accessible at http://${iface.address}:${PORT}`);
            }
        }
    }
});