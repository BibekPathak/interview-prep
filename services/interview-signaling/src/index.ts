import { WebSocketServer } from 'ws';
import { createServer } from 'http';
import { URL } from 'url';

interface Client {
  ws: any;
  userId: string;
  role: string;
  interviewId: string;
}

interface InterviewRoom {
  interviewId: string;
  clients: Map<string, Client>;
}

const server = createServer();
const wss = new WebSocketServer({ server });

// Store active interview rooms
const rooms = new Map<string, InterviewRoom>();

wss.on('connection', (ws, req) => {
  const url = new URL(req.url!, `http://${req.headers.host}`);
  const interviewId = url.pathname.split('/').pop()!;
  
  console.log(`New WebSocket connection for interview: ${interviewId}`);
  
  let client: Client | null = null;

  ws.on('message', (data) => {
    try {
      const message = JSON.parse(data.toString());
      console.log('Received message:', message.type, 'for interview:', interviewId);

      switch (message.type) {
        case 'join':
          // Create or get interview room
          if (!rooms.has(interviewId)) {
            rooms.set(interviewId, {
              interviewId,
              clients: new Map()
            });
          }
          
          const room = rooms.get(interviewId)!;
          
          // Add client to room
          client = {
            ws,
            userId: message.userId,
            role: message.role,
            interviewId
          };
          
          room.clients.set(message.userId, client);
          
          console.log(`User ${message.userId} (${message.role}) joined interview ${interviewId}`);
          console.log(`Room ${interviewId} now has ${room.clients.size} clients:`, Array.from(room.clients.keys()));
          
          // Notify other clients in the room
          let notified = false;
          room.clients.forEach((otherClient, otherUserId) => {
            if (otherUserId !== message.userId && otherClient.ws.readyState === 1) {
              console.log(`  -> Notifying ${otherUserId} about new user ${message.userId}`);
              otherClient.ws.send(JSON.stringify({
                type: 'user-joined',
                userId: message.userId,
                role: message.role
              }));
              notified = true;
            }
          });
          if (!notified) {
            console.log(`  -> No other clients to notify`);
          }
          
          // Send confirmation to joining client
          ws.send(JSON.stringify({
            type: 'joined',
            interviewId,
            userId: message.userId
          }));
          break;

        case 'offer':
        case 'answer':
        case 'ice-candidate':
        case 'code-update':
        case 'reaction':
          // Forward signaling messages to other clients in the room
          const targetRoom = rooms.get(interviewId);
          if (targetRoom) {
            console.log(`Forwarding ${message.type} from ${message.userId} to other clients in room ${interviewId}`);
            let forwarded = false;
            targetRoom.clients.forEach((otherClient, otherUserId) => {
              if (otherUserId !== message.userId && otherClient.ws.readyState === 1) {
                console.log(`  -> Forwarding to ${otherUserId}`);
                otherClient.ws.send(JSON.stringify(message));
                forwarded = true;
              }
            });
            if (!forwarded) {
              console.log(`  -> No other clients to forward to`);
            }
          } else {
            console.log(`  -> Room ${interviewId} not found`);
          }
          break;
        case 'whiteboard-event':
          // Forward whiteboard events to other clients in the room
          console.log(`=== WHITEBOARD EVENT RECEIVED ===`);
          console.log(`From user: ${message.userId}`);
          console.log(`Interview ID: ${interviewId}`);
          console.log(`Payload:`, message.payload);
          
          const whiteboardRoom = rooms.get(interviewId);
          if (whiteboardRoom) {
            console.log(`Room found with ${whiteboardRoom.clients.size} clients:`, Array.from(whiteboardRoom.clients.keys()));
            let forwarded = false;
            whiteboardRoom.clients.forEach((otherClient, otherUserId) => {
              if (otherUserId !== message.userId && otherClient.ws.readyState === 1) {
                console.log(`  -> Forwarding whiteboard event to ${otherUserId}`);
                try {
                  otherClient.ws.send(JSON.stringify(message));
                  console.log(`  -> Successfully sent to ${otherUserId}`);
                  forwarded = true;
                } catch (error) {
                  console.error(`  -> Error sending to ${otherUserId}:`, error);
                }
              } else if (otherUserId === message.userId) {
                console.log(`  -> Skipping sender ${otherUserId}`);
              } else {
                console.log(`  -> Client ${otherUserId} not ready (state: ${otherClient.ws.readyState})`);
              }
            });
            if (!forwarded) {
              console.log(`  -> No other clients to forward whiteboard event to`);
            }
          } else {
            console.log(`  -> Room ${interviewId} not found for whiteboard event`);
          }
          console.log(`=== END WHITEBOARD EVENT ===`);
          break;

        default:
          console.log('Unknown message type:', message.type);
      }
    } catch (error) {
      console.error('Error processing message:', error);
    }
  });

  ws.on('close', () => {
    if (client) {
      const room = rooms.get(interviewId);
      if (room) {
        room.clients.delete(client.userId);
        
        // Notify other clients about the disconnection
        room.clients.forEach((otherClient) => {
          if (otherClient.ws.readyState === 1) {
            otherClient.ws.send(JSON.stringify({
              type: 'user-left',
              userId: client!.userId
            }));
          }
        });
        
        // Clean up empty rooms
        if (room.clients.size === 0) {
          rooms.delete(interviewId);
          console.log(`Interview room ${interviewId} cleaned up`);
        }
      }
      
      console.log(`User ${client.userId} left interview ${interviewId}`);
    }
  });

  ws.on('error', (error) => {
    console.error('WebSocket error:', error);
  });
});

const PORT = process.env.PORT || 4500;

server.listen(PORT, () => {
  console.log(`Interview signaling server running on port ${PORT}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('Shutting down signaling server...');
  wss.close(() => {
    server.close(() => {
      console.log('Signaling server stopped');
      process.exit(0);
    });
  });
});
