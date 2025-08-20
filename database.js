// Simple file-based database for users and games
const fs = require('fs').promises;
const path = require('path');

class Database {
    constructor() {
        this.dataDir = path.join(__dirname, 'data');
        this.usersFile = path.join(this.dataDir, 'users.json');
        this.gamesFile = path.join(this.dataDir, 'games.json');
        this.ratingsFile = path.join(this.dataDir, 'ratings.json');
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
}

module.exports = new Database();