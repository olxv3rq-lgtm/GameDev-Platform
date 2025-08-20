// Simple file-based database for users and games
const fs = require('fs').promises;
const path = require('path');

class Database {
    constructor() {
        this.dataDir = path.join(__dirname, 'data');
        this.usersFile = path.join(this.dataDir, 'users.json');
        this.gamesFile = path.join(this.dataDir, 'games.json');
        this.ratingsFile = path.join(this.dataDir, 'ratings.json');
        this.friendsFile = path.join(this.dataDir, 'friends.json');
        this.messagesFile = path.join(this.dataDir, 'messages.json');
        this.followsFile = path.join(this.dataDir, 'follows.json');
        this.commentsFile = path.join(this.dataDir, 'comments.json');
        this.groupsFile = path.join(this.dataDir, 'groups.json');
        this.groupMembersFile = path.join(this.dataDir, 'groupMembers.json');
        this.groupMessagesFile = path.join(this.dataDir, 'groupMessages.json');
        this.init();
    }

    async init() {
        try {
            await fs.mkdir(this.dataDir, { recursive: true });
            
            // Initialize files if they don't exist
            try {
                await fs.access(this.usersFile);
            } catch {
                await fs.writeFile(this.usersFile, JSON.stringify([]));
            }
            
            try {
                await fs.access(this.gamesFile);
            } catch {
                await fs.writeFile(this.gamesFile, JSON.stringify([]));
            }
            
            try {
                await fs.access(this.ratingsFile);
            } catch {
                await fs.writeFile(this.ratingsFile, JSON.stringify([]));
            }
            
            try {
                await fs.access(this.friendsFile);
            } catch {
                await fs.writeFile(this.friendsFile, JSON.stringify([]));
            }
            
            try {
                await fs.access(this.messagesFile);
            } catch {
                await fs.writeFile(this.messagesFile, JSON.stringify([]));
            }
            
            try {
                await fs.access(this.followsFile);
            } catch {
                await fs.writeFile(this.followsFile, JSON.stringify([]));
            }
            
            try {
                await fs.access(this.commentsFile);
            } catch {
                await fs.writeFile(this.commentsFile, JSON.stringify([]));
            }
            
            try {
                await fs.access(this.groupsFile);
            } catch {
                await fs.writeFile(this.groupsFile, JSON.stringify([]));
            }
            
            try {
                await fs.access(this.groupMembersFile);
            } catch {
                await fs.writeFile(this.groupMembersFile, JSON.stringify([]));
            }
            
            try {
                await fs.access(this.groupMessagesFile);
            } catch {
                await fs.writeFile(this.groupMessagesFile, JSON.stringify([]));
            }
        } catch (error) {
            console.error('Database initialization error:', error);
        }
    }

    async readFile(filePath) {
        try {
            const data = await fs.readFile(filePath, 'utf8');
            return JSON.parse(data);
        } catch (error) {
            console.error('Error reading file:', error);
            return [];
        }
    }

    async writeFile(filePath, data) {
        try {
            await fs.writeFile(filePath, JSON.stringify(data, null, 2));
        } catch (error) {
            console.error('Error writing file:', error);
        }
    }

    // User methods
    async getUsers() {
        return await this.readFile(this.usersFile);
    }

    async addUser(user) {
        const users = await this.getUsers();
        users.push(user);
        await this.writeFile(this.usersFile, users);
        return user;
    }

    async findUserByEmail(email) {
        const users = await this.getUsers();
        return users.find(user => user.email === email);
    }

    async findUserById(id) {
        const users = await this.getUsers();
        return users.find(user => user.id === id);
    }

    // Game methods
    async getGames() {
        return await this.readFile(this.gamesFile);
    }

    async addGame(game) {
        const games = await this.getGames();
        games.push(game);
        await this.writeFile(this.gamesFile, games);
        return game;
    }

    async updateGame(gameId, updates) {
        const games = await this.getGames();
        const index = games.findIndex(game => game.id === gameId);
        if (index !== -1) {
            games[index] = { ...games[index], ...updates };
            await this.writeFile(this.gamesFile, games);
            return games[index];
        }
        return null;
    }

    async deleteGame(gameId) {
        const games = await this.getGames();
        const filteredGames = games.filter(game => game.id !== gameId);
        await this.writeFile(this.gamesFile, filteredGames);
        return true;
    }

    // Rating methods
    async getRatings() {
        return await this.readFile(this.ratingsFile);
    }

    async addRating(rating) {
        const ratings = await this.getRatings();
        // Remove existing rating from same user for same game
        const filteredRatings = ratings.filter(r => 
            !(r.gameId === rating.gameId && r.userId === rating.userId)
        );
        filteredRatings.push(rating);
        await this.writeFile(this.ratingsFile, filteredRatings);
        return rating;
    }

    async getGameRatings(gameId) {
        const ratings = await this.getRatings();
        return ratings.filter(rating => rating.gameId === gameId);
    }

    // Social Features Methods
    
    // Friends methods
    async getFriends() {
        return await this.readFile(this.friendsFile);
    }

    async addFriend(friendship) {
        const friends = await this.getFriends();
        friends.push(friendship);
        await this.writeFile(this.friendsFile, friends);
        return friendship;
    }

    async getUserFriends(userId) {
        const friends = await this.getFriends();
        return friends.filter(f => 
            (f.userId === userId || f.friendId === userId) && f.status === 'accepted'
        );
    }

    async getPendingFriendRequests(userId) {
        const friends = await this.getFriends();
        return friends.filter(f => 
            f.friendId === userId && f.status === 'pending'
        );
    }

    async getFriendRequest(userId, friendId) {
        const friends = await this.getFriends();
        return friends.find(f => 
            (f.userId === userId && f.friendId === friendId) ||
            (f.userId === friendId && f.friendId === userId)
        );
    }

    async updateFriendship(userId, friendId, status) {
        const friends = await this.getFriends();
        const index = friends.findIndex(f => 
            (f.userId === userId && f.friendId === friendId) ||
            (f.userId === friendId && f.friendId === userId)
        );
        if (index !== -1) {
            friends[index].status = status;
            friends[index].updatedAt = new Date().toISOString();
            await this.writeFile(this.friendsFile, friends);
            return friends[index];
        }
        return null;
    }

    async deleteFriendship(userId, friendId) {
        const friends = await this.getFriends();
        const filteredFriends = friends.filter(f => 
            !((f.userId === userId && f.friendId === friendId) ||
              (f.userId === friendId && f.friendId === userId))
        );
        await this.writeFile(this.friendsFile, filteredFriends);
        return true;
    }

    // Messages methods
    async getMessages() {
        return await this.readFile(this.messagesFile);
    }

    async addMessage(message) {
        const messages = await this.getMessages();
        messages.push(message);
        await this.writeFile(this.messagesFile, messages);
        return message;
    }

    async getConversation(userId1, userId2) {
        const messages = await this.getMessages();
        return messages.filter(m => 
            (m.senderId === userId1 && m.receiverId === userId2) ||
            (m.senderId === userId2 && m.receiverId === userId1)
        ).sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    }

    async getUserConversations(userId) {
        const messages = await this.getMessages();
        const conversations = {};
        
        messages.forEach(msg => {
            if (msg.senderId === userId || msg.receiverId === userId) {
                const otherUserId = msg.senderId === userId ? msg.receiverId : msg.senderId;
                if (!conversations[otherUserId] || new Date(msg.createdAt) > new Date(conversations[otherUserId].createdAt)) {
                    conversations[otherUserId] = msg;
                }
            }
        });
        
        return Object.values(conversations);
    }

    // Follows methods
    async getFollows() {
        return await this.readFile(this.followsFile);
    }

    async addFollow(follow) {
        const follows = await this.getFollows();
        follows.push(follow);
        await this.writeFile(this.followsFile, follows);
        return follow;
    }

    async removeFollow(followerId, followingId) {
        const follows = await this.getFollows();
        const filteredFollows = follows.filter(f => 
            !(f.followerId === followerId && f.followingId === followingId)
        );
        await this.writeFile(this.followsFile, filteredFollows);
        return true;
    }

    async getUserFollowers(userId) {
        const follows = await this.getFollows();
        return follows.filter(f => f.followingId === userId);
    }

    async getUserFollowing(userId) {
        const follows = await this.getFollows();
        return follows.filter(f => f.followerId === userId);
    }

    async isFollowing(followerId, followingId) {
        const follows = await this.getFollows();
        return follows.some(f => f.followerId === followerId && f.followingId === followingId);
    }

    // Comments methods
    async getComments() {
        return await this.readFile(this.commentsFile);
    }

    async addComment(comment) {
        const comments = await this.getComments();
        comments.push(comment);
        await this.writeFile(this.commentsFile, comments);
        return comment;
    }

    async getGameComments(gameId) {
        const comments = await this.getComments();
        return comments.filter(c => c.gameId === gameId)
                      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    // Search methods
    async searchUsers(query) {
        const users = await this.getUsers();
        return users.filter(user => 
            user.username.toLowerCase().includes(query.toLowerCase()) ||
            user.email.toLowerCase().includes(query.toLowerCase())
        ).map(user => ({
            id: user.id,
            username: user.username,
            email: user.email,
            gamesCreated: user.gamesCreated || 0,
            createdAt: user.createdAt
        }));
    }

    async searchGames(query) {
        const games = await this.getGames();
        return games.filter(game => 
            game.title.toLowerCase().includes(query.toLowerCase()) ||
            game.description.toLowerCase().includes(query.toLowerCase()) ||
            (game.tags && game.tags.some(tag => tag.toLowerCase().includes(query.toLowerCase())))
        );
    }

    // Group Chat Methods
    
    // Groups methods
    async getGroups() {
        return await this.readFile(this.groupsFile);
    }

    async createGroup(group) {
        const groups = await this.getGroups();
        groups.push(group);
        await this.writeFile(this.groupsFile, groups);
        return group;
    }

    async findGroupById(groupId) {
        const groups = await this.getGroups();
        return groups.find(group => group.id === groupId);
    }

    async updateGroup(groupId, updates) {
        const groups = await this.getGroups();
        const index = groups.findIndex(group => group.id === groupId);
        if (index !== -1) {
            groups[index] = { ...groups[index], ...updates };
            await this.writeFile(this.groupsFile, groups);
            return groups[index];
        }
        return null;
    }

    async deleteGroup(groupId) {
        const groups = await this.getGroups();
        const filteredGroups = groups.filter(group => group.id !== groupId);
        await this.writeFile(this.groupsFile, filteredGroups);
        return true;
    }

    // Group members methods
    async getGroupMembers() {
        return await this.readFile(this.groupMembersFile);
    }

    async addGroupMember(membership) {
        const members = await this.getGroupMembers();
        members.push(membership);
        await this.writeFile(this.groupMembersFile, members);
        return membership;
    }

    async getGroupMembersByGroupId(groupId) {
        const members = await this.getGroupMembers();
        return members.filter(member => member.groupId === groupId);
    }

    async getGroupMembersByUserId(userId) {
        const members = await this.getGroupMembers();
        return members.filter(member => member.userId === userId);
    }

    async isUserInGroup(userId, groupId) {
        const members = await this.getGroupMembers();
        return members.some(member => member.userId === userId && member.groupId === groupId);
    }

    async removeUserFromGroup(userId, groupId) {
        const members = await this.getGroupMembers();
        const filteredMembers = members.filter(member => 
            !(member.userId === userId && member.groupId === groupId)
        );
        await this.writeFile(this.groupMembersFile, filteredMembers);
        return true;
    }

    // Group messages methods
    async getGroupMessages() {
        return await this.readFile(this.groupMessagesFile);
    }

    async addGroupMessage(message) {
        const messages = await this.getGroupMessages();
        messages.push(message);
        await this.writeFile(this.groupMessagesFile, messages);
        return message;
    }

    async getGroupMessagesByGroupId(groupId) {
        const messages = await this.getGroupMessages();
        return messages.filter(message => message.groupId === groupId)
                      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    }
}

module.exports = new Database();