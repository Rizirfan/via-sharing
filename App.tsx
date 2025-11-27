import React, { useState, useRef, useEffect } from 'react';
import { usePeer } from './hooks/usePeer';
import { analyzeSharedFile } from './services/geminiService';
import { 
  Wifi, 
  Send, 
  Download, 
  FileText, 
  Image as ImageIcon, 
  Cpu, 
  Loader2, 
  Share2, 
  Copy, 
  Check, 
  ArrowRight,
  ShieldCheck,
  Smartphone,
  Monitor,
  QrCode,
  X,
  HelpCircle,
  Info
} from 'lucide-react';
import { SharedFile } from './types';

// --- Sub-components ---

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'success' | 'ghost';
  icon?: React.ElementType;
}

const Button: React.FC<ButtonProps> = ({ 
  children, 
  onClick, 
  variant = 'primary', 
  className = '', 
  disabled = false,
  icon: Icon,
  ...props
}) => {
  const baseStyle = "flex items-center justify-center px-4 py-3 rounded-xl font-medium transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed";
  const variants = {
    primary: "bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-500/20 active:scale-95",
    secondary: "bg-surface hover:bg-gray-700 text-gray-200 border border-gray-700",
    success: "bg-green-600 hover:bg-green-500 text-white shadow-lg shadow-green-500/20",
    ghost: "bg-transparent hover:bg-gray-800 text-gray-400 hover:text-white"
  };
  
  return (
    <button 
      onClick={onClick} 
      disabled={disabled}
      className={`${baseStyle} ${variants[variant]} ${className}`}
      {...props}
    >
      {Icon && <Icon className="w-5 h-5 mr-2" />}
      {children}
    </button>
  );
};

const Card = ({ children, className = '' }: { children: React.ReactNode, className?: string }) => (
  <div className={`bg-surface/50 backdrop-blur-sm border border-gray-700/50 rounded-2xl p-6 ${className}`}>
    {children}
  </div>
);

const FileIcon = ({ type }: { type: string }) => {
  if (type.startsWith('image/')) return <ImageIcon className="w-8 h-8 text-purple-400" />;
  if (type.startsWith('video/')) return <Monitor className="w-8 h-8 text-red-400" />;
  if (type.startsWith('audio/')) return <Wifi className="w-8 h-8 text-yellow-400" />;
  return <FileText className="w-8 h-8 text-blue-400" />;
};

interface FileCardProps {
  file: SharedFile;
  onAnalyze: (file: SharedFile) => void;
}

const FileCard: React.FC<FileCardProps> = ({ 
  file, 
  onAnalyze 
}) => {
  const isImage = file.type.startsWith('image/');
  const isText = file.type.startsWith('text/') || file.type === 'application/json';
  const canAnalyze = (isImage || isText) && file.data;

  const handleDownload = () => {
    if (!file.data) return;
    const url = URL.createObjectURL(file.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-gray-800/40 border border-gray-700 rounded-xl p-4 mb-3 hover:border-gray-600 transition-colors animate-fade-in">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start space-x-4 overflow-hidden">
          <div className="p-3 bg-gray-900 rounded-lg shrink-0">
            <FileIcon type={file.type} />
          </div>
          <div className="min-w-0 flex-1">
            <h4 className="font-medium text-gray-200 truncate" title={file.name}>
              {file.name}
            </h4>
            <div className="flex items-center space-x-2 text-xs text-gray-400 mt-1">
              <span>{(file.size / 1024 / 1024).toFixed(2)} MB</span>
              <span>•</span>
              <span className={file.direction === 'incoming' ? "text-green-400" : "text-blue-400"}>
                {file.direction === 'incoming' ? 'Received' : 'Sent'}
              </span>
              {file.status === 'completed' && <Check className="w-3 h-3 text-green-500" />}
            </div>
          </div>
        </div>
        
        {file.direction === 'incoming' && file.status === 'completed' && (
          <Button variant="ghost" className="p-2 h-auto shrink-0" onClick={handleDownload} title="Download">
            <Download className="w-5 h-5" />
          </Button>
        )}
      </div>

      {/* AI Analysis Section */}
      <div className="mt-3 pt-3 border-t border-gray-700/30">
        {file.aiAnalysis ? (
          <div className="bg-blue-900/10 rounded-lg p-3 border border-blue-500/10">
            <div className="flex items-center text-blue-300 text-xs font-semibold mb-1">
              <Cpu className="w-3 h-3 mr-1.5" />
              AI Analysis
            </div>
            <p className="text-gray-300 text-xs leading-relaxed whitespace-pre-line">
              {file.aiAnalysis}
            </p>
          </div>
        ) : (
          <div className="flex items-center justify-between">
            {canAnalyze ? (
              <button
                onClick={() => onAnalyze(file)}
                disabled={file.isAnalyzing}
                className="flex items-center text-xs font-medium text-purple-400 hover:text-purple-300 transition-colors disabled:opacity-50"
              >
                {file.isAnalyzing ? (
                  <>
                    <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                    Analyzing Content...
                  </>
                ) : (
                  <>
                    <Cpu className="w-3 h-3 mr-1" />
                    Analyze with Gemini AI
                  </>
                )}
              </button>
            ) : (
              <span className="text-[10px] text-gray-600">Analysis not available for this file type</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// --- Connection Guide Component ---
const ConnectionGuide = () => (
  <div className="flex-1 flex flex-col items-center justify-center p-8 text-center animate-fade-in">
    <div className="bg-surface/50 p-6 rounded-2xl border border-gray-700/50 max-w-md w-full shadow-2xl">
      <div className="w-16 h-16 bg-blue-600/20 rounded-full flex items-center justify-center mx-auto mb-6 ring-1 ring-blue-500/30">
        <Wifi className="w-8 h-8 text-blue-400" />
      </div>
      <h3 className="text-xl font-bold text-white mb-2">How to Connect</h3>
      <p className="text-gray-400 text-sm mb-6">Follow these steps to pair your devices</p>
      
      <div className="space-y-4 text-left">
        <div className="flex items-start p-3 bg-gray-800/30 rounded-lg border border-gray-700/30">
          <div className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-bold mt-0.5 mr-3 shrink-0 shadow-lg shadow-blue-600/20">1</div>
          <div>
             <p className="text-sm text-gray-200 font-medium">Open on second device</p>
             <p className="text-xs text-gray-400 mt-0.5">Open this app on your other phone or PC.</p>
          </div>
        </div>
        <div className="flex items-start p-3 bg-gray-800/30 rounded-lg border border-gray-700/30">
          <div className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-bold mt-0.5 mr-3 shrink-0 shadow-lg shadow-blue-600/20">2</div>
          <div>
             <p className="text-sm text-gray-200 font-medium">Find the ID</p>
             <p className="text-xs text-gray-400 mt-0.5">Look for the "Device ID" on the other device.</p>
          </div>
        </div>
        <div className="flex items-start p-3 bg-gray-800/30 rounded-lg border border-gray-700/30">
          <div className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-bold mt-0.5 mr-3 shrink-0 shadow-lg shadow-blue-600/20">3</div>
          <div>
             <p className="text-sm text-gray-200 font-medium">Connect</p>
             <p className="text-xs text-gray-400 mt-0.5">Enter that ID in the box on the left and click Connect.</p>
          </div>
        </div>
      </div>
      
      <div className="mt-6 pt-4 border-t border-gray-700/50 flex items-center justify-center text-xs text-gray-500">
        <Info className="w-3 h-3 mr-1.5" />
        Both devices must be online
      </div>
    </div>
  </div>
);

// --- Main App Component ---

const App: React.FC = () => {
  const { 
    myId, 
    connectedPeerId, 
    isConnecting, 
    error, 
    files, 
    connectToPeer, 
    sendFile, 
    updateFileAnalysis,
    setFileAnalyzing 
  } = usePeer();
  
  const [remoteIdInput, setRemoteIdInput] = useState('');
  const [isCopied, setIsCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Auto-scroll to latest file
  const filesEndRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    filesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [files]);

  const copyToClipboard = () => {
    navigator.clipboard.writeText(myId);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      sendFile(e.target.files[0]);
    }
    // Reset input
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleAnalyze = async (file: SharedFile) => {
    if (!file.data) return;
    
    setFileAnalyzing(file.id, true);
    
    // Slight delay to allow UI to update state before heavy async operation
    setTimeout(async () => {
        const result = await analyzeSharedFile(file.data!, file.name);
        updateFileAnalysis(file.id, result);
    }, 100);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-dark to-slate-900 text-gray-100 font-sans selection:bg-blue-500/30">
      <div className="container mx-auto px-4 py-6 md:py-8 max-w-5xl h-screen flex flex-col">
        
        {/* Header */}
        <header className="flex items-center justify-between mb-6 shrink-0">
          <div className="flex items-center space-x-3">
            <div className="bg-blue-600 p-2 rounded-xl shadow-lg shadow-blue-500/20">
              <Wifi className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-blue-200">
                LocalDrop AI
              </h1>
            </div>
          </div>
          
          <div className="flex items-center space-x-3">
             <button 
                onClick={() => setShowGuide(!showGuide)}
                className="p-2 text-gray-400 hover:text-white transition-colors rounded-lg hover:bg-white/5 md:hidden"
             >
                <HelpCircle className="w-5 h-5" />
             </button>
             <div className={`px-3 py-1.5 rounded-full text-xs font-semibold border flex items-center transition-colors ${connectedPeerId ? 'bg-green-500/10 border-green-500/30 text-green-400' : 'bg-gray-800/50 border-gray-700 text-gray-400'}`}>
                <div className={`w-2 h-2 rounded-full mr-2 ${connectedPeerId ? 'bg-green-400 animate-pulse' : 'bg-gray-500'}`} />
                {connectedPeerId ? 'Connected' : 'Offline'}
             </div>
          </div>
        </header>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col md:flex-row gap-6 overflow-hidden min-h-0">
          
          {/* Left Panel: Connection & Status */}
          <div className={`w-full md:w-80 flex flex-col gap-4 shrink-0 overflow-y-auto md:overflow-visible pb-4 md:pb-0 ${showGuide ? 'hidden md:flex' : 'flex'}`}>
            
            {/* My Device Card */}
            <Card className="relative overflow-hidden group border-blue-500/20 bg-blue-900/5">
              <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none">
                <Share2 className="w-24 h-24 text-blue-500" />
              </div>
              <h2 className="text-xs font-bold text-blue-400 uppercase tracking-wider mb-4 flex items-center">
                Your Device ID
                <Info className="w-3 h-3 ml-1 text-blue-500/50" />
              </h2>
              
              <div className="flex items-center justify-between bg-gray-900/80 rounded-xl p-1 border border-blue-500/30 mb-4 shadow-inner">
                <span className="text-2xl font-mono font-bold text-white tracking-widest px-4 py-2 flex-1 text-center select-all">
                  {myId || <span className="animate-pulse">...</span>}
                </span>
                <div className="flex border-l border-gray-700">
                  <button 
                    onClick={() => setShowQr(!showQr)}
                    className={`p-3 hover:bg-white/10 transition-colors ${showQr ? 'text-blue-400' : 'text-gray-400'}`}
                    title="Show QR Code"
                  >
                    <QrCode className="w-5 h-5" />
                  </button>
                  <button 
                    onClick={copyToClipboard}
                    className="p-3 hover:bg-white/10 transition-colors rounded-r-xl"
                    title="Copy ID"
                  >
                    {isCopied ? <Check className="w-5 h-5 text-green-400" /> : <Copy className="w-5 h-5 text-gray-400" />}
                  </button>
                </div>
              </div>

              {showQr && myId && (
                <div className="mb-4 flex flex-col items-center justify-center bg-white p-2 rounded-xl animate-fade-in-down shadow-lg">
                   <img 
                     src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${myId}&bgcolor=ffffff&color=000000&margin=0`} 
                     alt="QR Code" 
                     className="w-40 h-40"
                   />
                   <p className="text-[10px] text-gray-800 mt-2 font-medium">Scan to share ID</p>
                </div>
              )}
              
              <p className="text-[11px] text-gray-500 leading-relaxed">
                Share this ID with the device you want to connect to.
              </p>
            </Card>

            {/* Connect Panel */}
            <Card className={`transition-colors duration-300 ${connectedPeerId ? 'border-green-500/30 bg-green-900/5' : ''}`}>
              <h2 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-4">
                {connectedPeerId ? 'Connected Device' : 'Remote Connection'}
              </h2>

              {connectedPeerId ? (
                <div className="text-center py-4">
                  <div className="w-14 h-14 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-3 border border-green-500/30 shadow-[0_0_15px_rgba(34,197,94,0.2)]">
                    <Smartphone className="w-7 h-7 text-green-400" />
                  </div>
                  <h3 className="text-base font-bold text-white mb-0.5">Device Paired</h3>
                  <p className="text-xs text-gray-400 font-mono mb-4">{connectedPeerId}</p>
                  
                  <div className="p-2 bg-green-900/20 rounded-lg border border-green-500/20">
                     <p className="text-[10px] text-green-400">Connection established via WebRTC</p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                     <label className="text-[10px] text-gray-500 mb-1.5 block uppercase font-semibold">Enter Peer ID</label>
                     <div className="relative group">
                       <input 
                         type="text" 
                         value={remoteIdInput}
                         onChange={(e) => setRemoteIdInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                         placeholder="XXXXXX"
                         className="w-full bg-gray-900/80 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-600 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 font-mono text-center text-lg uppercase tracking-[0.2em] transition-all"
                         maxLength={6}
                       />
                       {remoteIdInput && (
                         <button 
                           onClick={() => setRemoteIdInput('')}
                           className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white"
                         >
                           <X className="w-4 h-4" />
                         </button>
                       )}
                     </div>
                  </div>
                  
                  <Button 
                    onClick={() => connectToPeer(remoteIdInput)} 
                    disabled={isConnecting || remoteIdInput.length < 6}
                    className="w-full"
                  >
                    {isConnecting ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Connecting...
                      </>
                    ) : (
                      <>
                        Connect <ArrowRight className="w-4 h-4 ml-2" />
                      </>
                    )}
                  </Button>
                  
                  {error && (
                    <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-xs text-center animate-shake break-words">
                      {error}
                    </div>
                  )}
                </div>
              )}
            </Card>

            {/* Helper Hint (Desktop) */}
            {!connectedPeerId && (
                <div className="px-4 py-3 bg-blue-900/10 border border-blue-500/10 rounded-xl hidden md:block">
                    <div className="flex items-start">
                        <Info className="w-4 h-4 text-blue-400 mt-0.5 mr-2 shrink-0" />
                        <p className="text-[10px] text-blue-300 leading-tight">
                            Enter the ID from the other device in the box above to pair.
                        </p>
                    </div>
                </div>
            )}
          </div>

          {/* Right Panel: File Transfer Area */}
          <div className={`flex-1 flex flex-col bg-surface/30 border border-gray-700/50 rounded-2xl overflow-hidden backdrop-blur-sm relative shadow-2xl ${showGuide ? 'block' : 'hidden md:flex'}`}>
            
            {/* Background pattern */}
            <div className="absolute inset-0 opacity-5 pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, gray 1px, transparent 0)', backgroundSize: '24px 24px' }}></div>

            {/* Drop Zone / Empty State / Guide */}
            {!files.length && !connectedPeerId && (
              <ConnectionGuide />
            )}

            {files.length > 0 && (
               <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3 custom-scrollbar relative z-10">
                 {files.map(file => (
                   <FileCard 
                     key={file.id} 
                     file={file} 
                     onAnalyze={handleAnalyze} 
                   />
                 ))}
                 <div ref={filesEndRef} />
               </div>
            )}

            {/* Footer Action Area */}
            {connectedPeerId && (
              <div className="p-4 sm:p-6 bg-gray-900/90 border-t border-gray-800 backdrop-blur-md relative z-20">
                 <input 
                   type="file" 
                   ref={fileInputRef} 
                   className="hidden" 
                   onChange={handleFileSelect} 
                 />
                 <Button 
                   onClick={() => fileInputRef.current?.click()} 
                   className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 border-0 h-12 text-lg shadow-blue-900/20"
                   icon={Send}
                 >
                   Select File to Send
                 </Button>
                 <p className="text-center text-[10px] text-gray-500 mt-3 font-medium">
                   <ShieldCheck className="w-3 h-3 inline mr-1 text-green-500" />
                   End-to-End Encrypted • Peer-to-Peer Transfer
                 </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;