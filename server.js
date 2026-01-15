const WebSocket = require('ws');
const server = new WebSocket.Server({ port: 8080 });
console.log('🚀 Serveur WebSocket démarré sur le port 8080');

const players = new Map();
let waitingPlayer = null;

class GameRoom {
  constructor(player1, player2) {
    this.player1 = player1;
    this.player2 = player2;
    this.player1Id = 'player1_' + Date.now();
    this.player2Id = 'player2_' + Date.now();
    this.roomId = 'room_' + Date.now();
    
    console.log(`🎮 Nouvelle salle créée: ${this.roomId}`);
    
    // État de la balle
    this.ballState = {
      ballX: 0,
      ballY: 0,
      ballSpeed: 0.008,
      ballSpeedMultiplier: 1.0,
      ballXDirection: Math.random() > 0.5 ? 1 : -1,
      ballYDirection: 1,
    };
    
    this.gameState = {
      player1X: 0,
      player2X: 0,
      player1Score: 0,
      player2Score: 0,
    };

    this.gameInterval = null;
    this.isGameRunning = false;
    this.playersConnected = new Set([player1, player2]);
  }

  start() {
    console.log(`🎯 Début de partie dans ${this.roomId}`);
    
    // Envoyer UN SEUL message de début à chaque joueur
    const player1StartMsg = JSON.stringify({
      type: 'game_start',
      payload: {
        yourId: this.player1Id,
        opponentId: this.player2Id,
        playerNumber: 1,
        roomId: this.roomId
      }
    });

    const player2StartMsg = JSON.stringify({
      type: 'game_start', 
      payload: {
        yourId: this.player2Id,
        opponentId: this.player1Id,
        playerNumber: 2,
        roomId: this.roomId
      }
    });

    this.safeSend(this.player1, player1StartMsg, 'game_start');
    this.safeSend(this.player2, player2StartMsg, 'game_start');
    
    this.startGameLoop();
  }

  safeSend(socket, message, messageType) {
    if (socket && socket.readyState === 1) {
      try {
        socket.send(message);
      } catch (error) {
        console.error(`❌ Erreur envoi ${messageType}:`, error);
      }
    }
  }

  startGameLoop() {
    if (this.isGameRunning) {
      console.log('⚠️ Boucle de jeu déjà en cours');
      return;
    }
    
    this.isGameRunning = true;
    let lastTime = Date.now();
    console.log(`🔄 Boucle de jeu démarrée pour ${this.roomId}`);

    this.gameInterval = setInterval(() => {
      if (!this.isGameRunning) return;

      // Vérifier que les deux joueurs sont toujours connectés
      if (!this.playersConnected.has(this.player1) || !this.playersConnected.has(this.player2)) {
        console.log('⚠️ Joueur déconnecté, arrêt de la partie');
        this.stopGame();
        return;
      }

      const currentTime = Date.now();
      const deltaTime = (currentTime - lastTime) / 1000;
      lastTime = currentTime;

      this.updateBallPhysics(deltaTime);
      this.checkCollisions();
      this.broadcastGameState();

    }, 16);
  }

  updateBallPhysics(deltaTime) {
  const movement = this.ballState.ballSpeed * this.ballState.ballSpeedMultiplier;
  
  this.ballState.ballX += movement * this.ballState.ballXDirection * deltaTime * 60;
  this.ballState.ballY += movement * this.ballState.ballYDirection * deltaTime * 60;

  // Rebonds sur les murs
  if (this.ballState.ballX <= -0.95 || this.ballState.ballX >= 0.95) {
    this.ballState.ballXDirection *= -1;
    console.log(`🔁 Rebond mur: X=${this.ballState.ballX.toFixed(3)}`);
  }

  // Gestion des scores
  if (this.ballState.ballY >= 1.0) {
    this.handleScore('player2'); // J2 marque (balle en bas)
  } else if (this.ballState.ballY <= -1.0) {
    this.handleScore('player1'); // J1 marque (balle en haut)
  }
}

  // ========== PHYSIQUE UNIFIÉE ==========
  checkCollisions() {
  const paddleWidth = 0.4;
  const threshold = 0.02;
  
  // Collision Joueur 1 (en bas Y=0.9)
  if (this.ballState.ballY >= 0.9 - threshold && 
      this.ballState.ballY <= 0.9 + threshold) {
    
    if (this.ballState.ballX >= this.gameState.player1X - paddleWidth/2 && 
        this.ballState.ballX <= this.gameState.player1X + paddleWidth/2) {
      
      console.log(`🎯 COLLISION J1: BallX=${this.ballState.ballX.toFixed(3)}, PaddleX=${this.gameState.player1X.toFixed(3)}`);
      this.ballState.ballYDirection = -1; // Rebond vers le haut
      this.adjustBallDirectionAfterHit(this.gameState.player1X);
      return;
    }
  }

  // Collision Joueur 2 (en haut Y=-0.9)
  if (this.ballState.ballY <= -0.9 + threshold && 
      this.ballState.ballY >= -0.9 - threshold) {
    
    if (this.ballState.ballX >= this.gameState.player2X - paddleWidth/2 && 
        this.ballState.ballX <= this.gameState.player2X + paddleWidth/2) {
      
      console.log(`🎯 COLLISION J2: BallX=${this.ballState.ballX.toFixed(3)}, PaddleX=${this.gameState.player2X.toFixed(3)}`);
      this.ballState.ballYDirection = 1; // Rebond vers le bas
      this.adjustBallDirectionAfterHit(this.gameState.player2X);
      return;
    }
  }
}

  adjustBallDirectionAfterHit(paddleX) {
  const hitPosition = (this.ballState.ballX - paddleX) / (0.4 / 2);
  
  // Ajustement direction X basé sur où la balle touche la raquette
  if (hitPosition > 0.5) {
    this.ballState.ballXDirection = 1; // Droite forte
  } else if (hitPosition > 0.2) {
    this.ballState.ballXDirection = 0.5; // Droite légère
  } else if (hitPosition < -0.5) {
    this.ballState.ballXDirection = -1; // Gauche forte
  } else if (hitPosition < -0.2) {
    this.ballState.ballXDirection = -0.5; // Gauche légère
  } else {
    this.ballState.ballXDirection *= 0.8; // Réduction horizontale au centre
  }

  // Augmentation progressive de la vitesse
  if (this.ballState.ballSpeedMultiplier < 2.5) {
    this.ballState.ballSpeedMultiplier += 0.1;
  }
  
  console.log(`🎯 Rebond: hitPosition=${hitPosition.toFixed(3)}, XDirection=${this.ballState.ballXDirection}`);
}

  handleScore(scoringPlayer) {
  if (scoringPlayer === 'player1') {
    this.gameState.player1Score++;
    console.log(`🎯 ${this.roomId} - Joueur 1 marque! Score: ${this.gameState.player1Score}-${this.gameState.player2Score}`);
  } else {
    this.gameState.player2Score++;
    console.log(`🎯 ${this.roomId} - Joueur 2 marque! Score: ${this.gameState.player1Score}-${this.gameState.player2Score}`);
  }

  this.resetBall();
  this.broadcastScore();
}


  resetBall() {
  this.ballState.ballX = 0;
  this.ballState.ballY = 0;
  this.ballState.ballSpeedMultiplier = 1.0;
  this.ballState.ballXDirection = Math.random() > 0.5 ? 0.5 : -0.5;
  this.ballState.ballYDirection = Math.random() > 0.5 ? 0.5 : -0.5;
  
  // Normaliser la direction pour éviter les angles trop plats
  const magnitude = Math.sqrt(
    this.ballState.ballXDirection * this.ballState.ballXDirection + 
    this.ballState.ballYDirection * this.ballState.ballYDirection
  );
  
  this.ballState.ballXDirection /= magnitude;
  this.ballState.ballYDirection /= magnitude;
}

  broadcastGameState() {
  // ✅ Même balle pour tous (pas d'inversion nécessaire)
  const gameStateMessage = JSON.stringify({
    type: 'ball_state',
    payload: {
      ballX: this.ballState.ballX,
      ballY: this.ballState.ballY,
      ballSpeed: this.ballState.ballSpeed,
      timestamp: Date.now() // ✅ Pour la synchronisation
    }
  });

  this.safeSend(this.player1, gameStateMessage, 'ball_state');
  this.safeSend(this.player2, gameStateMessage, 'ball_state');
}

  broadcastScore() {
    const scoreMessage = JSON.stringify({
      type: 'score_update',
      payload: {
        player1Score: this.gameState.player1Score,
        player2Score: this.gameState.player2Score
      }
    });

    this.safeSend(this.player1, scoreMessage, 'score_update');
    this.safeSend(this.player2, scoreMessage, 'score_update');
  }

  
  updatePlayerPosition(playerId, positionX) {
  console.log(`📥 Position reçue: Joueur ${playerId}, X=${positionX}`);
  
  if (playerId === this.player1Id) {
    // ✅ J1 envoie en référentiel LOCAL (déjà correct pour absolu)
    this.gameState.player1X = positionX;
    
    // ✅ Pour J2 : inversion perspective (J1 à droite = J2 voit à gauche)
    this.safeSend(this.player2, JSON.stringify({
      type: 'opponent_move',
      payload: { positionX: -positionX }
    }), 'opponent_move');
    
  } else {
    // ❌ PROBLEME : J2 envoie en référentiel LOCAL 
    // Mais le serveur doit stocker en ABSOLU pour les collisions
    
    // ✅ Conversion : position locale J2 → position absolue
    const absolutePosition = -positionX;
    this.gameState.player2X = absolutePosition;
    
    // ✅ Pour J1 : position déjà correcte (J2 à gauche = J1 voit à droite)
    this.safeSend(this.player1, JSON.stringify({
      type: 'opponent_move',
      payload: { positionX: -positionX }
    }), 'opponent_move');
    
    console.log(`🔄 J2: Local ${positionX} → Absolu ${absolutePosition}`);
  }
  
  console.log(`💾 Positions absolues: J1=${this.gameState.player1X}, J2=${this.gameState.player2X}`);
}

  playerDisconnected(playerSocket) {
    this.playersConnected.delete(playerSocket);
    this.stopGame();
  }

  stopGame() {
    if (!this.isGameRunning) return;
    
    console.log(`🛑 Partie arrêtée: ${this.roomId}`);
    this.isGameRunning = false;
    
    if (this.gameInterval) {
      clearInterval(this.gameInterval);
      this.gameInterval = null;
    }
  }

  cleanup() {
    this.stopGame();
    this.playersConnected.clear();
  }
}

function handleMatchmaking(socket) {
  // Éviter les doublons
  if (players.has(socket)) {
    console.log('⚠️ Joueur déjà dans une partie');
    return;
  }

  if (waitingPlayer && waitingPlayer !== socket && waitingPlayer.readyState === 1) {
    console.log('🎯 Match trouvé! Création de la salle...');
    
    const room = new GameRoom(waitingPlayer, socket);
    
    players.set(waitingPlayer, { room, id: room.player1Id });
    players.set(socket, { room, id: room.player2Id });
    
    room.start();
    waitingPlayer = null;
  } else {
    if (waitingPlayer === socket) {
      console.log('⚠️ Joueur déjà en attente');
      return;
    }
    
    waitingPlayer = socket;
    console.log('⏳ Joueur en attente d\'adversaire...');
    
    const waitingMsg = JSON.stringify({
      type: 'matchmaking_waiting',
      payload: { message: 'En attente d\'un adversaire...' }
    });
    
    try {
      if (socket.readyState === 1) {
        socket.send(waitingMsg);
      }
    } catch (error) {
      console.error('❌ Erreur envoi attente:', error);
    }
  }
}

function handlePlayerMove(socket, payload) {
  const playerInfo = players.get(socket);
  if (playerInfo && playerInfo.room.isGameRunning) {
    playerInfo.room.updatePlayerPosition(playerInfo.id, payload.positionX);
  }
}

function handleDisconnection(socket) {
  console.log('🔌 Client déconnecté');
  
  const playerInfo = players.get(socket);
  if (playerInfo) {
    console.log(`🔌 Joueur ${playerInfo.id} déconnecté de la salle`);
    
    // Notifier l'adversaire
    const room = playerInfo.room;
    const opponent = room.player1 === socket ? room.player2 : room.player1;
    
    if (opponent && opponent.readyState === 1) {
      try {
        opponent.send(JSON.stringify({
          type: 'opponent_disconnected',
          payload: { message: 'Adversaire déconnecté' }
        }));
      } catch (error) {
        console.error('❌ Erreur envoi déconnexion:', error);
      }
    }
    
    // Nettoyer COMPLÈTEMENT
    room.playerDisconnected(socket);
    room.cleanup();
    
    players.delete(socket);
    if (opponent) {
      players.delete(opponent);
    }
  }
  
  if (waitingPlayer === socket) {
    waitingPlayer = null;
    console.log('⏳ Joueur en attente retiré');
  }
}

server.on('connection', (socket) => {
  console.log('✅ Nouvelle connexion client');

  socket.on('message', (message) => {
    try {
      const data = JSON.parse(message);
      
      switch (data.type) {
        case 'join_matchmaking':
          handleMatchmaking(socket);
          break;
          
        case 'player_move':
          handlePlayerMove(socket, data.payload);
          break;
      }
    } catch (error) {
      console.error('❌ Erreur parsing JSON:', error);
    }
  });

  socket.on('close', () => {
    handleDisconnection(socket);
  });

  socket.on('error', (error) => {
    console.error('❌ Erreur WebSocket:', error);
    handleDisconnection(socket);
  });
});

// Nettoyage périodique
setInterval(() => {
  console.log(`📊 Statut: ${players.size} joueurs actifs, ${waitingPlayer ? '1 en attente' : '0 en attente'}`);
}, 30000);

process.on('SIGINT', () => {
  console.log('🛑 Arrêt du serveur...');
  server.close(() => {
    console.log('✅ Serveur arrêté proprement');
    process.exit(0);
  });
});