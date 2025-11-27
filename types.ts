export interface PeerState {
  myId: string;
  connectedPeerId: string | null;
  isConnecting: boolean;
  error: string | null;
}

export interface SharedFile {
  id: string;
  name: string;
  size: number;
  type: string;
  data?: Blob; // Available only when received
  progress: number; // 0-100
  status: 'pending' | 'sending' | 'receiving' | 'completed' | 'error';
  direction: 'incoming' | 'outgoing';
  aiAnalysis?: string;
  isAnalyzing?: boolean;
}

export type MessageType = 'FILE_META' | 'FILE_CHUNK' | 'FILE_ACK';

export interface PeerMessage {
  type: MessageType;
  payload: any;
}

export interface FileMetaPayload {
  id: string;
  name: string;
  size: number;
  type: string;
}

export enum Tab {
  SEND = 'send',
  RECEIVE = 'receive',
  HISTORY = 'history'
}