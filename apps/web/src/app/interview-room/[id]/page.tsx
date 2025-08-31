'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import CodingPanel from '../../../components/CodingPanel';
import Whiteboard from '../../../components/Whiteboard';

// Whiteboard types aligned with component
type WhiteboardPoint = { x: number; y: number };
type WhiteboardStroke = {
  id: string;
  color: string;
  width: number;
  points: WhiteboardPoint[];
  type: 'draw' | 'line' | 'rectangle' | 'circle' | 'arrow' | 'text';
  fill?: boolean;
};
type WhiteboardText = {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  fontSize: number;
  fontFamily: string;
};

interface Interview {
  id: string;
  candidateId: string;
  interviewerId: string;
  startsAt: string;
  durationMin: number;
  type: string;
  status: string;
  category: string;
  meetingUrl?: string;
}

interface User {
  id: string;
  email: string;
  displayName: string;
  role: string;
}

export default function InterviewRoomPage() {
  const params = useParams();
  const interviewId = params.id as string;
  
  const [interview, setInterview] = useState<Interview | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [remoteUser, setRemoteUser] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const [showCodingPanel, setShowCodingPanel] = useState(false);
  const [showWhiteboard, setShowWhiteboard] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [reactions, setReactions] = useState<Array<{ id: number; emoji: string; target: 'local' | 'remote' }>>([]);
  const [whiteboardStrokes, setWhiteboardStrokes] = useState<WhiteboardStroke[]>([]);
  const [whiteboardTextElements, setWhiteboardTextElements] = useState<WhiteboardText[]>([]);
  const [code, setCode] = useState('');
  const [codeLanguage, setCodeLanguage] = useState('javascript');
  
  // Load whiteboard strokes from localStorage on mount
  useEffect(() => {
    try {
      const storageKey = `whiteboard_${interviewId}`;
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setWhiteboardStrokes(parsed);
      }
    } catch {}
  }, [interviewId]);
  
  // Load whiteboard text elements from localStorage on mount
  useEffect(() => {
    try {
      const storageKey = `whiteboard_text_${interviewId}`;
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setWhiteboardTextElements(parsed);
      }
    } catch {}
  }, [interviewId]);
  
  // Save whiteboard strokes to localStorage when they change
  useEffect(() => {
    try {
      const storageKey = `whiteboard_${interviewId}`;
      localStorage.setItem(storageKey, JSON.stringify(whiteboardStrokes));
    } catch {}
  }, [whiteboardStrokes, interviewId]);
  
  // Save whiteboard text elements to localStorage when they change
  useEffect(() => {
    try {
      const storageKey = `whiteboard_text_${interviewId}`;
      localStorage.setItem(storageKey, JSON.stringify(whiteboardTextElements));
    } catch {}
  }, [whiteboardTextElements, interviewId]);
  
  // Load code from localStorage on mount
  useEffect(() => {
    try {
      const savedCode = localStorage.getItem(`code_${interviewId}_${codeLanguage}`);
      if (savedCode) {
        setCode(savedCode);
      }
    } catch {}
  }, [interviewId, codeLanguage]);
  
  // Save code to localStorage when it changes
  useEffect(() => {
    try {
      localStorage.setItem(`code_${interviewId}_${codeLanguage}`, code);
    } catch {}
  }, [code, codeLanguage, interviewId]);
  
  // WebRTC refs
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const codeBufferRef = useRef<{ language: string; code: string } | null>(null);
  const redirectedRef = useRef(false);

  useEffect(() => {
    const loadInterview = async () => {
      try {
        const token = localStorage.getItem('token') || '';
        
        // Load interview details
        const interviewRes = await fetch(`http://localhost:4000/interviews/${interviewId}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const interviewData = await interviewRes.json();
        if (!interviewRes.ok) throw new Error(interviewData.error || 'Failed to load interview');
        setInterview(interviewData);

        // Load user details
        const userRes = await fetch('http://localhost:4000/auth/me', {
          headers: { Authorization: `Bearer ${token}` }
        });
        const userData = await userRes.json();
        if (!userRes.ok) throw new Error('Failed to load user');
        setUser(userData);

        // Calculate time left
        const startTime = new Date(interviewData.startsAt);
        const endTime = new Date(startTime.getTime() + interviewData.durationMin * 60 * 1000);
        const now = new Date();
        const remaining = Math.max(0, endTime.getTime() - now.getTime());
        setTimeLeft(Math.ceil(remaining / 60000)); // Convert to minutes

      } catch (e: any) {
        setError(e.message);
      }
    };

    loadInterview();
  }, [interviewId]);

  // Timer for interview duration
  useEffect(() => {
    if (timeLeft <= 0) return;
    
    const interval = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          // Interview ended
          handleInterviewEnd();
          return 0;
        }
        return prev - 1;
      });
    }, 60000); // Update every minute

    return () => clearInterval(interval);
  }, [timeLeft]);

  const redirectToFeedback = () => {
    if (redirectedRef.current) return;
    redirectedRef.current = true;
    try {
      if (wsRef.current) wsRef.current.close();
      if (peerConnectionRef.current) peerConnectionRef.current.close();
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach(track => track.stop());
      }
    } finally {
      window.location.href = `/interview-feedback/${interviewId}`;
    }
  };

  const handleInterviewEnd = async () => {
    try {
      const token = localStorage.getItem('token') || '';
      // Only interviewer updates status in backend; candidate just redirects
      if (user?.role === 'interviewer') {
        await fetch(`http://localhost:4000/interviews/${interviewId}/status`, {
          method: 'PATCH',
          headers: { 
            'Content-Type': 'application/json', 
            Authorization: `Bearer ${token}` 
          },
          body: JSON.stringify({ status: 'completed' }),
        });
      }
    } catch (error) {
      // Non-fatal for redirect
      console.error('Failed to update status on end:', error);
    } finally {
      redirectToFeedback();
    }
  };

  const toggleMute = () => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsMuted(!audioTrack.enabled);
      }
    }
  };

  const toggleVideo = () => {
    if (localStreamRef.current) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsVideoOff(!videoTrack.enabled);
      }
    }
  };

  const initializeWebRTC = async () => {
    try {
      setIsConnecting(true);
      
      // Get user media
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true
      });
      
      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }

      // Create peer connection
      const peerConnection = new RTCPeerConnection({
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' }
        ]
      });

      peerConnectionRef.current = peerConnection;

      // Add local stream tracks
      stream.getTracks().forEach(track => {
        peerConnection.addTrack(track, stream);
      });

      // Handle remote stream - SIMPLIFIED
      peerConnection.ontrack = (event) => {
        console.log('Remote track received:', event.track.kind);
        if (event.streams && event.streams.length > 0) {
          const remoteStream = event.streams[0];
          if (remoteVideoRef.current) {
            remoteVideoRef.current.srcObject = remoteStream;
          }
        }
      };
      
      // Handle connection state changes
      peerConnection.onconnectionstatechange = () => {
        console.log('Connection state:', peerConnection.connectionState);
        if (peerConnection.connectionState === 'connected') {
          setIsConnected(true);
          setIsConnecting(false);
          
          // Check if remote video is set up properly
          setTimeout(() => {
            if (remoteVideoRef.current && !remoteVideoRef.current.srcObject) {
              console.log('Remote video not set, checking for tracks...');
              const receivers = peerConnection.getReceivers();
              const videoReceiver = receivers.find(receiver => receiver.track?.kind === 'video');
              if (videoReceiver && videoReceiver.track) {
                console.log('Found video track, setting up remote video');
                const remoteStream = new MediaStream([videoReceiver.track]);
                remoteVideoRef.current.srcObject = remoteStream;
              }
            }
          }, 1000);
        } else if (peerConnection.connectionState === 'disconnected') {
          setIsConnected(false);
        } else if (peerConnection.connectionState === 'failed') {
          setIsConnected(false);
          setIsConnecting(false);
          setError('Failed to establish video connection. Please try again.');
        }
      };

      // Connect to signaling server
      const ws = new WebSocket(`ws://localhost:4500/interview-signaling/${interviewId}`);
      wsRef.current = ws;
      console.log('Connecting to WebSocket:', `ws://localhost:4500/interview-signaling/${interviewId}`);

      ws.onopen = () => {
        console.log('Connected to signaling server');
        const joinMessage = {
          type: 'join',
          userId: user?.id,
          role: user?.role
        };
        console.log('Sending join message:', joinMessage);
        ws.send(JSON.stringify(joinMessage));
      };

      ws.onerror = (error) => {
        console.error('WebSocket error:', error);
      };

      ws.onclose = (event) => {
        console.log('WebSocket closed:', event.code, event.reason);
      };

      ws.onmessage = async (event) => {
        try {
          const message = JSON.parse(event.data);
          console.log('Received message:', message.type);
          
          switch (message.type) {
            case 'joined':
              console.log('Joined room successfully');
              break;
              
            case 'user-joined':
              console.log('Remote user joined:', message.userId);
              setRemoteUser(message.userId);
              
              // Interviewer creates offer when candidate joins
              if (user?.role === 'interviewer') {
                setTimeout(async () => {
                  try {
                    console.log('Creating offer as interviewer');
                    const offer = await peerConnection.createOffer();
                    await peerConnection.setLocalDescription(offer);
                    ws.send(JSON.stringify({
                      type: 'offer',
                      offer: offer,
                      userId: user?.id
                    }));
                  } catch (error) {
                    console.error('Error creating offer:', error);
                  }
                }, 500);
              }
              break;
              
            case 'offer':
              console.log('Received offer, creating answer');
              try {
                await peerConnection.setRemoteDescription(new RTCSessionDescription(message.offer));
                const answer = await peerConnection.createAnswer();
                await peerConnection.setLocalDescription(answer);
                ws.send(JSON.stringify({
                  type: 'answer',
                  answer: answer,
                  userId: user?.id
                }));
              } catch (error: any) {
                console.error('Error handling offer:', error);
              }
              break;
              
            case 'answer':
              console.log('Received answer');
              try {
                await peerConnection.setRemoteDescription(new RTCSessionDescription(message.answer));
              } catch (error) {
                console.error('Error setting remote description:', error);
              }
              break;
              
            case 'ice-candidate':
              if (message.candidate) {
                try {
                  await peerConnection.addIceCandidate(new RTCIceCandidate(message.candidate));
                } catch (error) {
                  console.error('Error adding ICE candidate:', error);
                }
              }
              break;

            case 'code-update':
              // Receive remote code edits
              if (message.language && typeof message.code === 'string') {
                codeBufferRef.current = { language: message.language, code: message.code };
                // Let CodingPanel pick it up via custom event
                window.dispatchEvent(new CustomEvent('remote-code-update', {
                  detail: { language: message.language, code: message.code }
                }));
              }
              break;

            case 'whiteboard-event':
              console.log('Received whiteboard event:', message);
              console.log('Message payload:', message.payload);
              console.log('Message userId:', message.userId, 'Current user ID:', user?.id);
              if (message.payload) {
                console.log('Dispatching whiteboard remote event:', message.payload);
                window.dispatchEvent(new CustomEvent('whiteboard-remote', { detail: message.payload }));
              } else {
                console.warn('Whiteboard event received but no payload found:', message);
              }
              break;
              
            case 'user-left':
              console.log('Remote user left');
              setRemoteUser(null);
              break;

            case 'reaction':
              if (typeof message.emoji === 'string' && typeof message.userId === 'string') {
                const id = Date.now() + Math.random();
                // If remote sent the reaction, show on local video only
                const isFromRemote = message.userId !== user?.id;
                const target: 'local' | 'remote' = isFromRemote ? 'local' : 'remote';
                setReactions(prev => [...prev, { id, emoji: message.emoji, target }]);
                setTimeout(() => {
                  setReactions(prev => prev.filter(r => r.id !== id));
                }, 2000);
              }
              break;
          }
        } catch (error: any) {
          console.error('Error processing message:', error);
        }
      };

      ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        setError('Failed to connect to signaling server');
        setIsConnecting(false);
      };

      ws.onclose = () => {
        console.log('WebSocket closed');
        setIsConnected(false);
      };

      // Handle ICE candidates
      peerConnection.onicecandidate = (event) => {
        if (event.candidate && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({
            type: 'ice-candidate',
            candidate: event.candidate,
            userId: user?.id
          }));
        }
      };

    } catch (error) {
      console.error('Failed to initialize WebRTC:', error);
      setError('Failed to access camera/microphone. Please check permissions.');
      setIsConnecting(false);
    }
  };

  const endCall = () => {
    handleInterviewEnd();
  };

  // Poll interview status so candidate also leaves when interviewer ends early
  useEffect(() => {
    if (!interviewId || !user) return;
    const token = localStorage.getItem('token') || '';
    let isUnmounted = false;

    const checkStatus = async () => {
      try {
        const res = await fetch(`http://localhost:4000/interviews/${interviewId}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (!res.ok) return;
        const latest = await res.json();
        if (isUnmounted) return;

        const startTime = new Date(latest.startsAt);
        const endTime = new Date(startTime.getTime() + latest.durationMin * 60 * 1000);
        const isCompleted = latest.status === 'completed' || new Date() >= endTime;
        if (isCompleted) {
          redirectToFeedback();
        }
      } catch (_) {
        // ignore transient errors
      }
    };

    const interval = setInterval(checkStatus, 10000);
    // initial check
    checkStatus();

    return () => {
      isUnmounted = true;
      clearInterval(interval);
    };
  }, [interviewId, user]);

  const forceReconnect = async () => {
    console.log('Force reconnecting...');
    
    // Close existing connections
    if (wsRef.current) {
      wsRef.current.close();
    }
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => track.stop());
    }
    
    // Clear remote video
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }
    
    // Reset state
    setIsConnected(false);
    setIsConnecting(false);
    setRemoteUser(null);
    
    // Wait a moment then reconnect
    setTimeout(() => {
      initializeWebRTC();
    }, 1000);
  };

  const manuallySetRemoteStream = () => {
    if (peerConnectionRef.current && remoteVideoRef.current) {
      const receivers = peerConnectionRef.current.getReceivers();
      const videoReceiver = receivers.find(receiver => receiver.track?.kind === 'video');
      
      if (videoReceiver && videoReceiver.track) {
        console.log('Manually setting remote video stream');
        const remoteStream = new MediaStream([videoReceiver.track]);
        remoteVideoRef.current.srcObject = remoteStream;
      } else {
        console.log('No video track found for manual setup');
      }
    }
  };

  // Ensure video streams are maintained when layout changes
  useEffect(() => {
    const restoreStreams = () => {
      // Restore local video stream if it exists
      if (localStreamRef.current && localVideoRef.current && !localVideoRef.current.srcObject) {
        localVideoRef.current.srcObject = localStreamRef.current;
      }
      
      // Restore remote video stream if it exists
      if (peerConnectionRef.current && remoteVideoRef.current && !remoteVideoRef.current.srcObject) {
        const receivers = peerConnectionRef.current.getReceivers();
        const videoReceiver = receivers.find(receiver => receiver.track?.kind === 'video');
        if (videoReceiver && videoReceiver.track) {
          const remoteStream = new MediaStream([videoReceiver.track]);
          remoteVideoRef.current.srcObject = remoteStream;
        }
      }
    };

    // Restore immediately
    restoreStreams();
    
    // Also restore after a short delay to ensure DOM is ready
    const timeoutId = setTimeout(restoreStreams, 100);
    
    return () => clearTimeout(timeoutId);
  }, [showCodingPanel, showWhiteboard]); // Re-run when coding panel or whiteboard is toggled

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-white p-8 rounded-lg shadow-md max-w-md w-full">
          <h1 className="text-2xl font-bold text-red-600 mb-4">Error</h1>
          <p className="text-gray-600 mb-4">{error}</p>
          <button 
            onClick={() => window.location.href = '/'}
            className="w-full bg-blue-600 text-white py-2 px-4 rounded hover:bg-blue-700"
          >
            Return to Dashboard
          </button>
        </div>
      </div>
    );
  }

  if (!interview || !user) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-lg">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      {/* Header */}
      <div className="bg-gray-800 p-4 border-b border-gray-700">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">
              {interview.category} {interview.type} Interview
            </h1>
            <p className="text-gray-400 text-sm">
              {user.role === 'interviewer' ? 'Interviewer' : 'Candidate'} • 
              {timeLeft > 0 ? ` ${timeLeft} min remaining` : ' Interview ended'}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className={`w-3 h-3 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`}></div>
            <span className="text-sm">
              {isConnected ? 'Connected' : isConnecting ? 'Connecting...' : 'Disconnected'}
            </span>
          </div>
        </div>
      </div>

      {/* Video Grid */}
      <div className="max-w-6xl mx-auto p-4">
        {showCodingPanel ? (
          // Coding-focused layout: Videos on the left, coding panel on the right
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 h-[calc(100vh-200px)]">
            {/* Videos Section - Takes 1/4 of the width */}
            <div className="lg:col-span-1 space-y-4">
              {/* Local Video */}
              <div className="relative bg-gray-800 rounded-lg overflow-hidden h-48">
                <video
                  key="local-video"
                  ref={localVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 flex items-end justify-center p-2 space-x-2">
                  {reactions.filter(r => r.target === 'local').map(r => (
                    <span key={r.id} className="text-2xl animate-bounce">{r.emoji}</span>
                  ))}
                </div>
                <div className="absolute bottom-2 left-2 bg-black bg-opacity-50 px-2 py-1 rounded text-xs">
                  You ({user.displayName})
                </div>
              </div>

              {/* Remote Video */}
              <div className="relative bg-gray-800 rounded-lg overflow-hidden h-48">
                <video
                  key="remote-video"
                  ref={remoteVideoRef}
                  autoPlay
                  playsInline
                  muted={false}
                  className="w-full h-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 flex items-end justify-center p-2 space-x-2">
                  {reactions.filter(r => r.target === 'remote').map(r => (
                    <span key={r.id} className="text-2xl animate-bounce">{r.emoji}</span>
                  ))}
                </div>
                {!remoteUser && (
                  <div className="absolute inset-0 flex items-center justify-center bg-gray-800">
                    <div className="text-center">
                      <div className="text-3xl mb-2">👤</div>
                      <p className="text-gray-400 text-xs">Waiting for {user.role === 'interviewer' ? 'candidate' : 'interviewer'}...</p>
                    </div>
                  </div>
                )}
                {remoteUser && (
                  <div className="absolute bottom-2 left-2 bg-black bg-opacity-50 px-2 py-1 rounded text-xs">
                    {user.role === 'interviewer' ? 'Candidate' : 'Interviewer'}
                  </div>
                )}
              </div>
            </div>

            {/* Right Pane: Coding panel or Whiteboard */}
            <div className="lg:col-span-3">
              {showWhiteboard ? (
                <Whiteboard 
                  interviewId={interviewId} 
                  ws={wsRef.current} 
                  userId={user.id}
                  strokes={whiteboardStrokes}
                  onStrokesChange={setWhiteboardStrokes}
                  textElements={whiteboardTextElements}
                  onTextElementsChange={setWhiteboardTextElements}
                />
              ) : (
                <CodingPanel
                  isInterviewer={user.role === 'interviewer'}
                  interviewId={interviewId}
                  code={code}
                  language={codeLanguage}
                  onCodeChange={(newCode, newLanguage) => {
                    setCode(newCode);
                    setCodeLanguage(newLanguage);
                    // Broadcast code edits to the other peer
                    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
                      wsRef.current.send(JSON.stringify({
                        type: 'code-update',
                        userId: user?.id,
                        interviewId,
                        language: newLanguage,
                        code: newCode,
                      }));
                    }
                  }}
                />
              )}
            </div>
          </div>
        ) : showWhiteboard ? (
          // Whiteboard layout: Videos on the left, whiteboard on the right
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 h-[calc(100vh-200px)]">
            {/* Videos Section - Takes 1/4 of the width */}
            <div className="lg:col-span-1 space-y-4">
              {/* Local Video */}
              <div className="relative bg-gray-800 rounded-lg overflow-hidden h-48">
                <video
                  key="local-video"
                  ref={localVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 flex items-end justify-center p-2 space-x-2">
                  {reactions.filter(r => r.target === 'local').map(r => (
                    <span key={r.id} className="text-2xl animate-bounce">{r.emoji}</span>
                  ))}
                </div>
                <div className="absolute bottom-2 left-2 bg-black bg-opacity-50 px-2 py-1 rounded text-xs">
                  You ({user.displayName})
                </div>
              </div>

              {/* Remote Video */}
              <div className="relative bg-gray-800 rounded-lg overflow-hidden h-48">
                <video
                  key="remote-video"
                  ref={remoteVideoRef}
                  autoPlay
                  playsInline
                  muted={false}
                  className="w-full h-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 flex items-end justify-center p-2 space-x-2">
                  {reactions.filter(r => r.target === 'remote').map(r => (
                    <span key={r.id} className="text-2xl animate-bounce">{r.emoji}</span>
                  ))}
                </div>
                {!remoteUser && (
                  <div className="absolute inset-0 flex items-center justify-center bg-gray-800">
                    <div className="text-center">
                      <div className="text-3xl mb-2">👤</div>
                      <p className="text-gray-400 text-xs">Waiting for {user.role === 'interviewer' ? 'candidate' : 'interviewer'}...</p>
                    </div>
                  </div>
                )}
                {remoteUser && (
                  <div className="absolute bottom-2 left-2 bg-black bg-opacity-50 px-2 py-1 rounded text-xs">
                    {user.role === 'interviewer' ? 'Candidate' : 'Interviewer'}
                  </div>
                )}
              </div>
            </div>

            {/* Whiteboard - Takes 3/4 of the width */}
            <div className="lg:col-span-3">
              <Whiteboard 
                interviewId={interviewId} 
                ws={wsRef.current} 
                userId={user.id}
                strokes={whiteboardStrokes}
                onStrokesChange={setWhiteboardStrokes}
                textElements={whiteboardTextElements}
                onTextElementsChange={setWhiteboardTextElements}
              />
            </div>
          </div>
        ) : (
          // Normal layout: Two videos side by side
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 h-[calc(100vh-200px)]">
            {/* Local Video */}
            <div className="relative bg-gray-800 rounded-lg overflow-hidden">
              <video
                key="local-video"
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className="w-full h-full object-cover"
              />
              <div className="pointer-events-none absolute inset-0 flex items-end justify-center p-4 space-x-3">
                {reactions.filter(r => r.target === 'local').map(r => (
                  <span key={r.id} className="text-4xl animate-bounce">{r.emoji}</span>
                ))}
              </div>
              <div className="absolute bottom-4 left-4 bg-black bg-opacity-50 px-3 py-1 rounded text-sm">
                You ({user.displayName})
              </div>
            </div>

            {/* Remote Video */}
            <div className="relative bg-gray-800 rounded-lg overflow-hidden">
              <video
                key="remote-video"
                ref={remoteVideoRef}
                autoPlay
                playsInline
                muted={false}
                className="w-full h-full object-cover"
              />
              <div className="pointer-events-none absolute inset-0 flex items-end justify-center p-4 space-x-3">
                {reactions.filter(r => r.target === 'remote').map(r => (
                  <span key={r.id} className="text-4xl animate-bounce">{r.emoji}</span>
                ))}
              </div>
              {!remoteUser && (
                <div className="absolute inset-0 flex items-center justify-center bg-gray-800">
                  <div className="text-center">
                    <div className="text-6xl mb-4">👤</div>
                    <p className="text-gray-400">Waiting for {user.role === 'interviewer' ? 'candidate' : 'interviewer'} to join...</p>
                  </div>
                </div>
              )}
              {remoteUser && (
                <div className="absolute bottom-4 left-4 bg-black bg-opacity-50 px-3 py-1 rounded text-sm">
                  {user.role === 'interviewer' ? 'Candidate' : 'Interviewer'}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

        {/* Controls */}
        <div className="flex justify-center mt-6">
          <div className="flex items-center gap-4">
            {!isConnected && !isConnecting && (
              <button
                onClick={initializeWebRTC}
                className="bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-lg font-medium"
              >
                Join Interview
              </button>
            )}
            
            {isConnected && (
              <>
                <button
                  onClick={toggleMute}
                  className={`p-3 rounded-full transition-colors ${
                    isMuted 
                      ? 'bg-red-600 hover:bg-red-700 text-white' 
                      : 'bg-gray-700 hover:bg-gray-600 text-white'
                  }`}
                  title={isMuted ? 'Unmute' : 'Mute'}
                >
                  {isMuted ? '🔇' : '🎤'}
                </button>
                <button
                  onClick={toggleVideo}
                  className={`p-3 rounded-full transition-colors ${
                    isVideoOff 
                      ? 'bg-red-600 hover:bg-red-700 text-white' 
                      : 'bg-gray-700 hover:bg-gray-600 text-white'
                  }`}
                  title={isVideoOff ? 'Turn Video On' : 'Turn Video Off'}
                >
                  {isVideoOff ? '📵' : '📹'}
                </button>
                <button
                  onClick={async () => {
                    try {
                      if (!screenStreamRef.current) {
                        const screen = await (navigator.mediaDevices as any).getDisplayMedia({ video: true, audio: false });
                        screenStreamRef.current = screen;
                        const screenTrack = screen.getVideoTracks()[0];
                        const pc = peerConnectionRef.current;
                        const sender = pc?.getSenders().find(s => s.track && s.track.kind === 'video');
                        if (sender) {
                          await sender.replaceTrack(screenTrack);
                        }
                        screenTrack.onended = async () => {
                          // Revert to camera when sharing stops
                          const cameraTrack = localStreamRef.current?.getVideoTracks()[0] || null;
                          const s = peerConnectionRef.current?.getSenders().find(x => x.track && x.track.kind === 'video');
                          if (s && cameraTrack) await s.replaceTrack(cameraTrack);
                          screenStreamRef.current = null;
                        };
                      } else {
                        // Stop sharing and revert
                        screenStreamRef.current.getTracks().forEach(t => t.stop());
                        screenStreamRef.current = null;
                        const cameraTrack = localStreamRef.current?.getVideoTracks()[0] || null;
                        const sender = peerConnectionRef.current?.getSenders().find(s => s.track && s.track.kind === 'video');
                        if (sender && cameraTrack) await sender.replaceTrack(cameraTrack);
                      }
                    } catch (e) {
                      console.error('Screen share failed:', e);
                    }
                  }}
                  className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg text-sm"
                  title="Toggle Screen Share"
                >
                  🖥️ Share Screen
                </button>
                <button
                  onClick={() => {
                    // If whiteboard is open, switch panels instead of hiding the right pane
                    if (showWhiteboard) {
                      setShowWhiteboard(false);
                      setShowCodingPanel(true);
                    } else {
                      setShowCodingPanel(!showCodingPanel);
                    }
                  }}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm"
                  title="Toggle Coding Panel"
                >
                  {showCodingPanel ? '📺 Hide Code' : '💻 Show Code'}
                </button>
                <button
                  onClick={() => {
                    setShowCodingPanel(false);
                    setShowWhiteboard(!showWhiteboard);
                  }}
                  className="bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 rounded-lg text-sm"
                  title="Toggle Whiteboard"
                >
                  {showWhiteboard ? '✏️ Hide Board' : '🧑‍🏫 Whiteboard'}
                </button>
                <button
                  onClick={forceReconnect}
                  className="bg-yellow-600 hover:bg-yellow-700 text-white px-4 py-2 rounded-lg text-sm"
                  title="Reconnect"
                >
                  🔄 Reconnect
                </button>
                <button
                  onClick={manuallySetRemoteStream}
                  className="bg-orange-600 hover:bg-orange-700 text-white px-4 py-2 rounded-lg text-sm"
                  title="Manual Video Setup"
                >
                  🔧 Manual
                </button>
                {/* Reactions */}
                <div className="flex items-center gap-2">
                  {["👍","👎","👏","🎉","🔥","😊"].map(emo => (
                    <button
                      key={emo}
                      onClick={() => {
                        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
                          wsRef.current.send(JSON.stringify({
                            type: 'reaction',
                            userId: user?.id,
                            interviewId,
                            emoji: emo
                          }));
                        }
                        const id = Date.now() + Math.random();
                        // Local sender should show on remote panel only
                        setReactions(prev => [...prev, { id, emoji: emo, target: 'remote' }]);
                        setTimeout(() => setReactions(prev => prev.filter(r => r.id !== id)), 2000);
                      }}
                      className="bg-gray-700 hover:bg-gray-600 text-white px-3 py-2 rounded-lg text-sm"
                      title={`Send ${emo}`}
                    >
                      {emo}
                    </button>
                  ))}
                </div>
                <button
                  onClick={endCall}
                  className="bg-red-600 hover:bg-red-700 text-white px-6 py-3 rounded-lg font-medium"
                >
                  End Interview
                </button>
              </>
            )}
          </div>
        </div>
    </div>
  );
}
