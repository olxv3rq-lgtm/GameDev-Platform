// server.js - Enhanced backend server with authentication and game management

const express = require('express');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');
const multer = require('multer');
const db = require('./database');
const { createServer } = require('http');
const { Server } = require('socket.io');

const app = express();
const server = createServer(app);
const io = new Server(server);
const PORT = process.env.PORT || 8000;
const JWT_SECRET = 'your-secret-key-change-in-production';

// Store connected users
const connectedUsers = new Map();
// Store connected users to groups
const connectedGroupUsers = new Map();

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

app.get('/views/social.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'social.html'));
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

// Social Features API

// Search API
app.get('/api/search/users', authenticateToken, async (req, res) => {
    try {
        const { q } = req.query;
        if (!q || q.trim().length < 2) {
            return res.status(400).json({ error: 'Search query must be at least 2 characters' });
        }
        
        const users = await db.searchUsers(q.trim());
        res.json(users);
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

app.get('/api/search/games', async (req, res) => {
    try {
        const { q } = req.query;
        if (!q || q.trim().length < 2) {
            return res.status(400).json({ error: 'Search query must be at least 2 characters' });
        }
        
        const games = await db.searchGames(q.trim());
        res.json(games);
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

// Friends API
app.post('/api/friends/request', authenticateToken, async (req, res) => {
    try {
        const { friendId } = req.body;
        
        if (req.user.id === friendId) {
            return res.status(400).json({ error: 'Cannot send friend request to yourself' });
        }
        
        // Check if friendship already exists
        const existing = await db.getFriendRequest(req.user.id, friendId);
        if (existing) {
            return res.status(400).json({ error: 'Friend request already exists' });
        }
        
        const friendship = {
            id: Date.now().toString(),
            userId: req.user.id,
            friendId: friendId,
            status: 'pending',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        
        await db.addFriend(friendship);
        res.json({ message: 'Friend request sent', friendship });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

app.put('/api/friends/:friendshipId/accept', authenticateToken, async (req, res) => {
    try {
        const { friendId } = req.body;
        const updated = await db.updateFriendship(req.user.id, friendId, 'accepted');
        
        if (!updated) {
            return res.status(404).json({ error: 'Friend request not found' });
        }
        
        res.json({ message: 'Friend request accepted', friendship: updated });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

// Reject friend request
app.delete('/api/friends/:friendId/reject', authenticateToken, async (req, res) => {
    try {
        const { friendId } = req.params;
        const deleted = await db.deleteFriendship(req.user.id, friendId);
        
        if (!deleted) {
            return res.status(404).json({ error: 'Friend request not found' });
        }
        
        res.json({ message: 'Friend request rejected' });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

app.get('/api/friends', authenticateToken, async (req, res) => {
    try {
        const friends = await db.getUserFriends(req.user.id);
        
        // Get friend user details
        const friendsWithDetails = await Promise.all(friends.map(async (friendship) => {
            const friendId = friendship.userId === req.user.id ? friendship.friendId : friendship.userId;
            const friend = await db.findUserById(friendId);
            return {
                ...friendship,
                friend: friend ? {
                    id: friend.id,
                    username: friend.username,
                    gamesCreated: friend.gamesCreated || 0
                } : null
            };
        }));
        
        res.json(friendsWithDetails);
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

// Get pending friend requests
app.get('/api/friends/pending', authenticateToken, async (req, res) => {
    try {
        const pendingRequests = await db.getPendingFriendRequests(req.user.id);
        
        // Get user details for each request
        const pendingRequestsWithDetails = await Promise.all(pendingRequests.map(async (request) => {
            const user = await db.findUserById(request.userId);
            return {
                ...request,
                user: user ? {
                    id: user.id,
                    username: user.username,
                    gamesCreated: user.gamesCreated || 0
                } : null
            };
        }));
        
        res.json(pendingRequestsWithDetails);
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

// Messages API
app.post('/api/messages', authenticateToken, async (req, res) => {
    try {
        const { receiverId, content } = req.body;
        
        if (!content || content.trim().length === 0) {
            return res.status(400).json({ error: 'Message content is required' });
        }
        
        const message = {
            id: Date.now().toString(),
            senderId: req.user.id,
            receiverId: receiverId,
            content: content.trim(),
            createdAt: new Date().toISOString(),
            read: false
        };
        
        await db.addMessage(message);
        
        // Emit socket event for real-time update
        const receiverSocketId = connectedUsers.get(receiverId);
        if (receiverSocketId) {
            io.to(receiverSocketId).emit('new message', message);
        }
        
        res.json({ message: 'Message sent', data: message });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

app.get('/api/messages/:userId', authenticateToken, async (req, res) => {
    try {
        const { userId } = req.params;
        const conversation = await db.getConversation(req.user.id, userId);
        
        // Get other user details
        const otherUser = await db.findUserById(userId);
        
        res.json({
            conversation,
            otherUser: otherUser ? {
                id: otherUser.id,
                username: otherUser.username
            } : null
        });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

app.get('/api/conversations', authenticateToken, async (req, res) => {
    try {
        const conversations = await db.getUserConversations(req.user.id);
        
        // Get user details for each conversation
        const conversationsWithDetails = await Promise.all(conversations.map(async (msg) => {
            const otherUserId = msg.senderId === req.user.id ? msg.receiverId : msg.senderId;
            const otherUser = await db.findUserById(otherUserId);
            
            return {
                ...msg,
                otherUser: otherUser ? {
                    id: otherUser.id,
                    username: otherUser.username
                } : null
            };
        }));
        
        res.json(conversationsWithDetails);
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

// Follow API
app.post('/api/follow', authenticateToken, async (req, res) => {
    try {
        const { userId } = req.body;
        
        if (req.user.id === userId) {
            return res.status(400).json({ error: 'Cannot follow yourself' });
        }
        
        const isAlreadyFollowing = await db.isFollowing(req.user.id, userId);
        if (isAlreadyFollowing) {
            return res.status(400).json({ error: 'Already following this user' });
        }
        
        const follow = {
            id: Date.now().toString(),
            followerId: req.user.id,
            followingId: userId,
            createdAt: new Date().toISOString()
        };
        
        await db.addFollow(follow);
        res.json({ message: 'User followed successfully' });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

app.delete('/api/follow/:userId', authenticateToken, async (req, res) => {
    try {
        const { userId } = req.params;
        await db.removeFollow(req.user.id, userId);
        res.json({ message: 'User unfollowed successfully' });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

// Comments API
app.post('/api/games/:gameId/comments', authenticateToken, async (req, res) => {
    try {
        const { gameId } = req.params;
        const { content } = req.body;
        
        if (!content || content.trim().length === 0) {
            return res.status(400).json({ error: 'Comment content is required' });
        }
        
        const comment = {
            id: Date.now().toString(),
            gameId: gameId,
            userId: req.user.id,
            content: content.trim(),
            createdAt: new Date().toISOString()
        };
        
        await db.addComment(comment);
        
        // Get user details for response
        const user = await db.findUserById(req.user.id);
        const commentWithUser = {
            ...comment,
            user: {
                id: user.id,
                username: user.username
            }
        };
        
        res.json({ message: 'Comment added', comment: commentWithUser });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

app.get('/api/games/:gameId/comments', async (req, res) => {
    try {
        const { gameId } = req.params;
        const comments = await db.getGameComments(gameId);
        
        // Get user details for each comment
        const commentsWithUsers = await Promise.all(comments.map(async (comment) => {
            const user = await db.findUserById(comment.userId);
            return {
                ...comment,
                user: user ? {
                    id: user.id,
                    username: user.username
                } : null
            };
        }));
        
        res.json(commentsWithUsers);
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

// User Profile API
app.get('/api/users/:userId', authenticateToken, async (req, res) => {
    try {
        const { userId } = req.params;
        const user = await db.findUserById(userId);
        
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }
        
        // Get user's games
        const games = await db.getGames();
        const userGames = games.filter(game => game.creatorId === userId);
        
        // Get follow stats
        const followers = await db.getUserFollowers(userId);
        const following = await db.getUserFollowing(userId);
        
        // Check if current user is following this user
        const isFollowing = await db.isFollowing(req.user.id, userId);
        
        res.json({
            id: user.id,
            username: user.username,
            gamesCreated: userGames.length,
            createdAt: user.createdAt,
            games: userGames,
            followersCount: followers.length,
            followingCount: following.length,
            isFollowing: isFollowing
        });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

// Group Chat API

// Create a new group
app.post('/api/groups', authenticateToken, async (req, res) => {
    try {
        const { name, description, members } = req.body;
        
        if (!name || name.trim().length === 0) {
            return res.status(400).json({ error: 'Group name is required' });
        }
        
        // Create group
        const group = {
            id: Date.now().toString(),
            name: name.trim(),
            description: description ? description.trim() : '',
            creatorId: req.user.id,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        
        await db.createGroup(group);
        
        // Add creator as member
        const creatorMembership = {
            id: Date.now().toString(),
            groupId: group.id,
            userId: req.user.id,
            role: 'admin',
            joinedAt: new Date().toISOString()
        };
        
        await db.addGroupMember(creatorMembership);
        
        // Add other members if provided
        if (members && Array.isArray(members)) {
            for (const memberId of members) {
                // Skip if it's the creator (already added)
                if (memberId === req.user.id) continue;
                
                // Check if user exists
                const user = await db.findUserById(memberId);
                if (user) {
                    const membership = {
                        id: Date.now().toString(),
                        groupId: group.id,
                        userId: memberId,
                        role: 'member',
                        joinedAt: new Date().toISOString()
                    };
                    await db.addGroupMember(membership);
                }
            }
        }
        
        res.json({ message: 'Group created successfully', group });
    } catch (error) {
        console.error('Create group error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get user's groups
app.get('/api/groups', authenticateToken, async (req, res) => {
    try {
        const memberships = await db.getGroupMembersByUserId(req.user.id);
        const groupIds = [...new Set(memberships.map(m => m.groupId))];
        
        const groups = [];
        for (const groupId of groupIds) {
            const group = await db.findGroupById(groupId);
            if (group) {
                const members = await db.getGroupMembersByGroupId(groupId);
                groups.push({
                    ...group,
                    memberCount: members.length
                });
            }
        }
        
        res.json(groups);
    } catch (error) {
        console.error('Get groups error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get group details
app.get('/api/groups/:groupId', authenticateToken, async (req, res) => {
    try {
        const { groupId } = req.params;
        
        // Check if user is member of the group
        const isMember = await db.isUserInGroup(req.user.id, groupId);
        if (!isMember) {
            return res.status(403).json({ error: 'Not a member of this group' });
        }
        
        const group = await db.findGroupById(groupId);
        if (!group) {
            return res.status(404).json({ error: 'Group not found' });
        }
        
        const members = await db.getGroupMembersByGroupId(groupId);
        const memberDetails = await Promise.all(members.map(async (member) => {
            const user = await db.findUserById(member.userId);
            return {
                ...member,
                user: user ? {
                    id: user.id,
                    username: user.username
                } : null
            };
        }));
        
        res.json({
            ...group,
            members: memberDetails
        });
    } catch (error) {
        console.error('Get group details error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Add user to group
app.post('/api/groups/:groupId/members', authenticateToken, async (req, res) => {
    try {
        const { groupId } = req.params;
        const { userId } = req.body;
        
        // Check if group exists
        const group = await db.findGroupById(groupId);
        if (!group) {
            return res.status(404).json({ error: 'Group not found' });
        }
        
        // Check if user exists
        const user = await db.findUserById(userId);
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }
        
        // Check if user is already a member
        const isAlreadyMember = await db.isUserInGroup(userId, groupId);
        if (isAlreadyMember) {
            return res.status(400).json({ error: 'User is already a member of this group' });
        }
        
        // Add user to group
        const membership = {
            id: Date.now().toString(),
            groupId: groupId,
            userId: userId,
            role: 'member',
            joinedAt: new Date().toISOString()
        };
        
        await db.addGroupMember(membership);
        
        res.json({ message: 'User added to group successfully', membership });
    } catch (error) {
        console.error('Add member to group error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Remove user from group
app.delete('/api/groups/:groupId/members/:userId', authenticateToken, async (req, res) => {
    try {
        const { groupId, userId } = req.params;
        
        // Check if group exists
        const group = await db.findGroupById(groupId);
        if (!group) {
            return res.status(404).json({ error: 'Group not found' });
        }
        
        // Check if user is a member
        const isMember = await db.isUserInGroup(userId, groupId);
        if (!isMember) {
            return res.status(400).json({ error: 'User is not a member of this group' });
        }
        
        // Prevent removing the group creator
        if (group.creatorId === userId) {
            return res.status(400).json({ error: 'Cannot remove the group creator' });
        }
        
        // Remove user from group
        await db.removeUserFromGroup(userId, groupId);
        
        res.json({ message: 'User removed from group successfully' });
    } catch (error) {
        console.error('Remove member from group error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Send group message
app.post('/api/groups/:groupId/messages', authenticateToken, async (req, res) => {
    try {
        const { groupId } = req.params;
        const { content } = req.body;
        
        if (!content || content.trim().length === 0) {
            return res.status(400).json({ error: 'Message content is required' });
        }
        
        // Check if group exists
        const group = await db.findGroupById(groupId);
        if (!group) {
            return res.status(404).json({ error: 'Group not found' });
        }
        
        // Check if user is member of the group
        const isMember = await db.isUserInGroup(req.user.id, groupId);
        if (!isMember) {
            return res.status(403).json({ error: 'Not a member of this group' });
        }
        
        const message = {
            id: Date.now().toString(),
            groupId: groupId,
            senderId: req.user.id,
            content: content.trim(),
            createdAt: new Date().toISOString()
        };
        
        await db.addGroupMessage(message);
        
        // Emit socket event for real-time update
        const groupMembers = await db.getGroupMembersByGroupId(groupId);
        for (const member of groupMembers) {
            if (member.userId !== req.user.id) { // Don't send to sender
                const memberSocketId = connectedUsers.get(member.userId);
                if (memberSocketId) {
                    io.to(memberSocketId).emit('new group message', message);
                }
            }
        }
        
        res.json({ message: 'Message sent', data: message });
    } catch (error) {
        console.error('Send group message error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get group messages
app.get('/api/groups/:groupId/messages', authenticateToken, async (req, res) => {
    try {
        const { groupId } = req.params;
        
        // Check if group exists
        const group = await db.findGroupById(groupId);
        if (!group) {
            return res.status(404).json({ error: 'Group not found' });
        }
        
        // Check if user is member of the group
        const isMember = await db.isUserInGroup(req.user.id, groupId);
        if (!isMember) {
            return res.status(403).json({ error: 'Not a member of this group' });
        }
        
        const messages = await db.getGroupMessagesByGroupId(groupId);
        
        // Get user details for each message
        const messagesWithUsers = await Promise.all(messages.map(async (message) => {
            const user = await db.findUserById(message.senderId);
            return {
                ...message,
                user: user ? {
                    id: user.id,
                    username: user.username
                } : null
            };
        }));
        
        res.json(messagesWithUsers);
    } catch (error) {
        console.error('Get group messages error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Socket.IO connection handling
io.on('connection', (socket) => {
    console.log('User connected:', socket.id);
    
    // Handle user joining
    socket.on('user joined', (userId) => {
        connectedUsers.set(userId, socket.id);
        console.log(`User ${userId} joined with socket ${socket.id}`);
    });
    
    // Handle user joining a group
    socket.on('user joined group', (data) => {
        const { userId, groupId } = data;
        if (!connectedGroupUsers.has(groupId)) {
            connectedGroupUsers.set(groupId, new Set());
        }
        connectedGroupUsers.get(groupId).add(userId);
        console.log(`User ${userId} joined group ${groupId}`);
    });
    
    // Handle sending messages
    socket.on('send message', async (data) => {
        try {
            const { senderId, receiverId, content } = data;
            
            // Save message to database
            const message = {
                id: Date.now().toString(),
                senderId: senderId,
                receiverId: receiverId,
                content: content.trim(),
                createdAt: new Date().toISOString(),
                read: false
            };
            
            await db.addMessage(message);
            
            // Emit to receiver if online
            const receiverSocketId = connectedUsers.get(receiverId);
            if (receiverSocketId) {
                io.to(receiverSocketId).emit('new message', message);
            }
            
            // Emit to sender for confirmation
            const senderSocketId = connectedUsers.get(senderId);
            if (senderSocketId) {
                io.to(senderSocketId).emit('message sent', message);
            }
        } catch (error) {
            console.error('Error sending message:', error);
        }
    });
    
    // Handle sending group messages
    socket.on('send group message', async (data) => {
        try {
            const { senderId, groupId, content } = data;
            
            // Save message to database
            const message = {
                id: Date.now().toString(),
                groupId: groupId,
                senderId: senderId,
                content: content.trim(),
                createdAt: new Date().toISOString()
            };
            
            await db.addGroupMessage(message);
            
            // Emit to all group members (except sender)
            if (connectedGroupUsers.has(groupId)) {
                const groupMembers = connectedGroupUsers.get(groupId);
                for (const memberId of groupMembers) {
                    if (memberId !== senderId) {
                        const memberSocketId = connectedUsers.get(memberId);
                        if (memberSocketId) {
                            io.to(memberSocketId).emit('new group message', message);
                        }
                    }
                }
            }
            
            // Emit to sender for confirmation
            const senderSocketId = connectedUsers.get(senderId);
            if (senderSocketId) {
                io.to(senderSocketId).emit('group message sent', message);
            }
        } catch (error) {
            console.error('Error sending group message:', error);
        }
    });
    
    // Handle user disconnecting
    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
        // Remove user from connected users map
        for (const [userId, socketId] of connectedUsers.entries()) {
            if (socketId === socket.id) {
                connectedUsers.delete(userId);
                break;
            }
        }
        
        // Remove user from all group connections
        for (const [groupId, members] of connectedGroupUsers.entries()) {
            for (const memberId of members) {
                const memberSocketId = connectedUsers.get(memberId);
                if (memberSocketId === socket.id) {
                    members.delete(memberId);
                    break;
                }
            }
            // Clean up empty group sets
            if (members.size === 0) {
                connectedGroupUsers.delete(groupId);
            }
        }
    });
});

// Start the server
server.listen(PORT, () => {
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