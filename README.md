# WebSocket Ping Pong Server

## Description

This is a real-time multiplayer Ping Pong game server built using Node.js and WebSocket technology. The server facilitates matchmaking between players and manages game sessions, including ball physics, scoring, and player movements. It supports two-player games where players can join a matchmaking queue and compete in a classic Pong-style game.

The server is designed to handle multiple concurrent games, ensuring smooth real-time communication between clients and the server. It includes features like automatic matchmaking, game state synchronization, collision detection, and score tracking.

## Technologies Used

- **Node.js**: JavaScript runtime environment for server-side execution.
- **WebSocket (ws library)**: Enables real-time, bidirectional communication between the server and clients.
- **Nodemon** (dev dependency): Automatically restarts the server during development when file changes are detected.

## Purpose

The primary purpose of this server is to provide a backend for a multiplayer Ping Pong game. It allows clients (e.g., web browsers or mobile apps) to connect via WebSocket and participate in real-time games. The server handles:

- Player matchmaking and room creation.
- Game logic, including ball movement, paddle collisions, and scoring.
- Real-time updates to ensure both players see the same game state.
- Disconnection handling to maintain game integrity.

This project serves as an example of implementing real-time multiplayer games using WebSockets and can be extended for more complex game features or integrated into larger applications.

## Installation

1. Ensure you have Node.js installed on your system (version 14 or higher recommended).
2. Clone or download the project files.
3. Navigate to the project directory in your terminal.
4. Install dependencies by running:
   ```
   npm install
   ```

## Running the Server

### Production Mode
To start the server in production mode:
```
npm start
```
This runs `node server.js` and starts the WebSocket server on port 8080.

### Development Mode
For development with automatic restarts on file changes:
```
npm run dev
```
This uses Nodemon to monitor file changes and restart the server automatically.

Once running, the server will log: "🚀 Serveur WebSocket démarré sur le port 8080" (WebSocket server started on port 8080).

## How It Works: Detailed Explanation for Beginners

This section breaks down the server's code into key components and functions, explaining their roles in simple terms. We'll cover the main parts of the code to help junior developers understand the flow.

### 1. Server Setup and Initialization
- **WebSocket Server Creation**: The server uses the `ws` library to create a WebSocket server on port 8080. This allows clients to connect and communicate in real-time.
- **Global Variables**:
  - `players`: A Map that stores connected players and their associated game rooms.
  - `waitingPlayer`: Holds a player waiting for a match.

### 2. GameRoom Class: The Heart of the Game
The `GameRoom` class represents a single game session between two players. It manages everything related to a match.

- **Constructor**: Initializes the room with two players, assigns unique IDs, and sets up initial game state (ball position, scores, etc.).
- **start()**: Begins the game by sending start messages to both players and starting the game loop.
- **startGameLoop()**: Runs a continuous loop (every 16ms) that updates the game state, checks for collisions, and broadcasts updates to players.

#### Ball Physics and Movement
- **updateBallPhysics(deltaTime)**: Moves the ball based on its speed and direction. Handles wall bounces and score detection.
- **checkCollisions()**: Detects if the ball hits a player's paddle. Uses thresholds to determine collision zones.
- **adjustBallDirectionAfterHit(paddleX)**: Changes the ball's direction based on where it hits the paddle, adding realism and strategy.
- **resetBall()**: Resets the ball to the center after a score, randomizing its direction.

#### Scoring and Broadcasting
- **handleScore(scoringPlayer)**: Increments the score for the player who scored and resets the ball.
- **broadcastGameState()**: Sends the current ball position to both players.
- **broadcastScore()**: Updates both players with the latest scores.

#### Player Management
- **updatePlayerPosition(playerId, positionX)**: Updates a player's paddle position and sends the opponent's position (with perspective adjustments).
- **playerDisconnected(playerSocket)**: Handles player disconnections by stopping the game and notifying the opponent.
- **stopGame()** and **cleanup()**: Properly end the game and free resources.

### 3. Matchmaking System
- **handleMatchmaking(socket)**: Manages the queue for players waiting to join a game. When two players are available, it creates a new `GameRoom` and starts the game.

### 4. Message Handling
The server listens for WebSocket messages from clients:
- **join_matchmaking**: Adds the player to the matchmaking queue.
- **player_move**: Updates the player's paddle position during the game.

### 5. Connection and Disconnection Handling
- **Connection Event**: Logs new connections and sets up message/error/close listeners.
- **Disconnection Handling**: Cleans up player data, stops games, and notifies opponents.

### 6. Utility and Cleanup
- **safeSend()**: Safely sends messages to clients, checking connection state.
- **Periodic Logging**: Every 30 seconds, logs the number of active players and waiting players.
- **Graceful Shutdown**: Handles SIGINT (Ctrl+C) to close the server properly.

## Client Integration

To connect a client (e.g., a web app), establish a WebSocket connection to `ws://localhost:8080`. Send JSON messages like:
- `{ "type": "join_matchmaking" }` to join a game.
- `{ "type": "player_move", "payload": { "positionX": 0.5 } }` to move the paddle.

The server will respond with game state updates, scores, and opponent moves.

## Troubleshooting

- **Port Issues**: Ensure port 8080 is not in use by another application.
- **Connection Errors**: Check that the client is sending valid JSON messages.
- **Game Not Starting**: Verify that at least two clients are connected and sending matchmaking requests.

## Future Enhancements

- Add support for more players or tournaments.
- Implement power-ups or different game modes.
- Add authentication for players.
- Optimize for lower latency in high-traffic scenarios.

This README provides a comprehensive overview to help beginners understand and contribute to the project. For more details, refer to the code comments in `server.js`.
