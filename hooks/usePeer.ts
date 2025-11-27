import { useState, useEffect, useRef, useCallback } from 'react';
import Peer, { DataConnection } from 'peerjs';
import { PeerState, SharedFile, PeerMessage, FileMetaPayload } from '../types';

// Utility to generate a random 6-character ID (avoiding ambiguous chars)
const generateId = () => {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let result = '';
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
};

export const usePeer = () => {
  const [state, setState] = useState<PeerState>({
    myId: '',
    connectedPeerId: null,
    isConnecting: false,
    error: null,
  });

  const [files, setFiles] = useState<SharedFile[]>([]);
  
  const peerRef = useRef<Peer | null>(null);
  const connRef = useRef<DataConnection | null>(null);
  
  // Track mounting state to prevent state updates on unmounted component
  const isMounted = useRef(true);

  // Handle incoming data
  const handleIncomingData = useCallback((data: any) => {
    if (data && data.type === 'FILE_META') {
      const payload = data.payload as FileMetaPayload;
      setFiles(prev => {
        // Prevent duplicates
        if (prev.some(f => f.id === payload.id)) return prev;
        return [...prev, {
          id: payload.id,
          name: payload.name,
          size: payload.size,
          type: payload.type,
          progress: 0,
          status: 'receiving',
          direction: 'incoming',
        }];
      });
    } else if (data && data.fileBlob && data.fileId) {
       // Received the actual file blob
       const blob = new Blob([data.fileBlob], { type: data.fileType });
       
       setFiles(prev => prev.map(f => {
         if (f.id === data.fileId) {
           return {
             ...f,
             data: blob,
             progress: 100,
             status: 'completed'
           };
         }
         return f;
       }));
    }
  }, []);

  // Setup connection handlers
  const setupConnection = useCallback((conn: DataConnection) => {
    // Logic to handle existing connections
    if (connRef.current) {
        // If we are already connected to this peer and it is open, we might need to handle it.
        // If conn is different but to same peer, we prefer the new one usually or keep old.
        // To be safe and avoid "InvalidStateError", we ensure no overlapping active connection attempts.
        if (connRef.current.peer === conn.peer && connRef.current.open) {
            // If already connected and open, we might just want to use the existing one
            // But if this is a new incoming connection, maybe the old one is stale.
            // Let's close the old one to be safe.
            connRef.current.close();
        } else if (connRef.current !== conn) {
            connRef.current.close();
        }
    }
    
    connRef.current = conn;
    
    conn.on('open', () => {
      if (isMounted.current) {
        setState(prev => ({ ...prev, connectedPeerId: conn.peer, isConnecting: false, error: null }));
      }
    });

    conn.on('data', (data) => handleIncomingData(data));

    conn.on('close', () => {
      if (isMounted.current && connRef.current === conn) {
        setState(prev => ({ ...prev, connectedPeerId: null, isConnecting: false }));
        // Only nullify if it's the current connection
        connRef.current = null;
      }
    });

    conn.on('error', (err) => {
        console.error("Connection error", err);
        if (isMounted.current) {
            setState(prev => ({ 
              ...prev, 
              error: "Connection lost. Please reconnect.", 
              isConnecting: false,
              connectedPeerId: null
            }));
        }
    });
  }, [handleIncomingData]);

  // Initialize Peer
  useEffect(() => {
    isMounted.current = true;
    const id = generateId();
    
    // Create new Peer
    const peer = new Peer(id, {
      debug: 1,
      config: {
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:global.stun.twilio.com:3478' }
        ]
      }
    });
    peerRef.current = peer;

    peer.on('open', (id) => {
      if (isMounted.current) {
        setState(prev => ({ ...prev, myId: id, error: null }));
      }
    });

    peer.on('connection', (conn) => {
      // Handle incoming connection
      console.log('Incoming connection from:', conn.peer);
      setupConnection(conn);
    });

    peer.on('error', (err) => {
      console.error('Peer error:', err);
      if (isMounted.current) {
        // Ignore certain non-critical errors or peer-unavailable during connect
        const errorMessage = err.type === 'peer-unavailable' 
            ? 'Peer ID not found. Check the ID and try again.' 
            : `Connection Error: ${err.type}`;
            
        setState(prev => ({ ...prev, error: errorMessage, isConnecting: false }));
      }
    });

    return () => {
      isMounted.current = false;
      if (connRef.current) {
          connRef.current.close();
          connRef.current = null;
      }
      peer.destroy();
      peerRef.current = null;
    };
  }, [setupConnection]);

  const connectToPeer = useCallback((peerId: string) => {
    if (!peerRef.current) return;
    if (state.connectedPeerId === peerId) return; // Already connected
    if (peerId === state.myId) {
        setState(prev => ({ ...prev, error: "Cannot connect to yourself" }));
        return;
    }

    // Clean up existing connection if any
    if (connRef.current) {
        connRef.current.close();
        connRef.current = null;
    }

    setState(prev => ({ ...prev, isConnecting: true, error: null }));
    
    try {
        const conn = peerRef.current.connect(peerId, {
            reliable: true
        });
        
        if (conn) {
            setupConnection(conn);
            
            // Connection timeout safety
            setTimeout(() => {
                if (isMounted.current && connRef.current === conn && !conn.open) {
                    setState(prev => {
                        if (prev.isConnecting) {
                            return {...prev, isConnecting: false, error: "Connection timed out. Check ID and network."};
                        }
                        return prev;
                    });
                }
            }, 10000);
        } else {
             setState(prev => ({ ...prev, isConnecting: false, error: "Failed to create connection" }));
        }
    } catch (err) {
        setState(prev => ({ ...prev, isConnecting: false, error: "Connection failed" }));
    }
  }, [state.connectedPeerId, state.myId, setupConnection]);

  const sendFile = useCallback((file: File) => {
    if (!connRef.current) return;

    const fileId = Math.random().toString(36).substring(7);
    
    const newFile: SharedFile = {
      id: fileId,
      name: file.name,
      size: file.size,
      type: file.type,
      data: file,
      progress: 0,
      status: 'sending',
      direction: 'outgoing'
    };

    setFiles(prev => [newFile, ...prev]);

    // 1. Send Metadata
    const metaMsg: PeerMessage = {
      type: 'FILE_META',
      payload: {
        id: fileId,
        name: file.name,
        size: file.size,
        type: file.type
      }
    };
    
    try {
        connRef.current.send(metaMsg);

        // 2. Send File Data
        // Small delay to ensure meta is processed first (although TCP/WebRTC usually ordered, good for UI logic)
        setTimeout(() => {
            if (connRef.current) {
                connRef.current.send({
                    fileId: fileId,
                    fileBlob: file,
                    fileType: file.type
                });
                
                setFiles(prev => prev.map(f => f.id === fileId ? { ...f, status: 'completed', progress: 100 } : f));
            }
        }, 500);
    } catch (e) {
        console.error("Send error", e);
        setFiles(prev => prev.map(f => f.id === fileId ? { ...f, status: 'error' } : f));
    }
  }, []);

  const updateFileAnalysis = useCallback((fileId: string, analysis: string) => {
    setFiles(prev => prev.map(f => 
      f.id === fileId ? { ...f, aiAnalysis: analysis, isAnalyzing: false } : f
    ));
  }, []);

  const setFileAnalyzing = useCallback((fileId: string, isAnalyzing: boolean) => {
     setFiles(prev => prev.map(f => 
      f.id === fileId ? { ...f, isAnalyzing } : f
    ));
  }, []);

  return {
    ...state,
    files,
    connectToPeer,
    sendFile,
    updateFileAnalysis,
    setFileAnalyzing
  };
};