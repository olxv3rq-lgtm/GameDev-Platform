// games.js - Handles fetching and displaying games

document.addEventListener('DOMContentLoaded', () => {
    const gamesList = document.getElementById('games');
    
    // Sample games data (in a real app, this would come from a server)
    const games = [
        { id: 1, title: 'Space Shooter', creator: 'Alice' },
        { id: 2, title: 'Puzzle Master', creator: 'Bob' },
        { id: 3, title: 'Platform Jumper', creator: 'Charlie' }
    ];
    
    // Display games
    games.forEach(game => {
        const listItem = document.createElement('li');
        listItem.innerHTML = `
            <h3>${game.title}</h3>
            <p>by ${game.creator}</p>
            <a href="#" class="button">Play</a>
        `;
        gamesList.appendChild(listItem);
    });
});