'use client';

import React, { useEffect, useRef, useState } from 'react';

type Point = { x: number; y: number };
type Stroke = { 
  id: string; 
  color: string; 
  width: number; 
  points: Point[]; 
  type: 'draw' | 'line' | 'rectangle' | 'circle' | 'arrow' | 'text';
  fill?: boolean;
};
type TextElement = { 
  id: string; 
  x: number; 
  y: number; 
  text: string; 
  color: string; 
  fontSize: number;
  fontFamily: string;
};

interface WhiteboardProps {
  interviewId: string;
  ws: WebSocket | null;
  userId?: string;
  strokes: Stroke[];
  onStrokesChange: React.Dispatch<React.SetStateAction<Stroke[]>>;
  textElements: TextElement[];
  onTextElementsChange: React.Dispatch<React.SetStateAction<TextElement[]>>;
}

export default function Whiteboard({ interviewId, ws, userId, strokes, onStrokesChange, textElements, onTextElementsChange }: WhiteboardProps) {
  console.log('Whiteboard component mounted with props:', { interviewId, userId, strokesCount: strokes.length, textElementsCount: textElements.length });
  console.log('WebSocket connection status:', ws ? `ReadyState: ${ws.readyState} (${ws.readyState === 1 ? 'OPEN' : 'NOT OPEN'})` : 'No WebSocket');
  
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [color, setColor] = useState('#1e40af');
  const [width, setWidth] = useState(2);
  const [tool, setTool] = useState<'hand' | 'draw' | 'line' | 'rectangle' | 'circle' | 'arrow' | 'text' | 'eraser'>('draw');
  const [fontSize, setFontSize] = useState(16);
  const [fontFamily, setFontFamily] = useState('Arial');
  const [fill, setFill] = useState(false);
  const currentStrokeRef = useRef<Stroke | null>(null);
  const startPointRef = useRef<Point | null>(null);
  const textInputRef = useRef<HTMLInputElement | null>(null);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const isPanningRef = useRef(false);

  // ---- Eraser helpers ----
  const distancePointToSegment = (p: Point, v: Point, w: Point) => {
    const l2 = (w.x - v.x) ** 2 + (w.y - v.y) ** 2;
    if (l2 === 0) return Math.hypot(p.x - v.x, p.y - v.y);
    let t = ((p.x - v.x) * (w.x - v.x) + (p.y - v.y) * (w.y - v.y)) / l2;
    t = Math.max(0, Math.min(1, t));
    const proj = { x: v.x + t * (w.x - v.x), y: v.y + t * (w.y - v.y) };
    return Math.hypot(p.x - proj.x, p.y - proj.y);
  };

  const isPointNearStroke = (pt: Point, stroke: Stroke, tolerance = 8) => {
    const pts = stroke.points;
    if (pts.length === 1) return Math.hypot(pt.x - pts[0].x, pt.y - pts[0].y) <= tolerance;
    for (let i = 0; i < pts.length - 1; i++) {
      if (distancePointToSegment(pt, pts[i], pts[i + 1]) <= tolerance) return true;
    }
    return false;
  };

  const eraseAt = (x: number, y: number) => {
    const point = { x, y };
    // Try strokes first
    const strokeIndex = strokes.findIndex(s => isPointNearStroke(point, s));
    if (strokeIndex >= 0) {
      const target = strokes[strokeIndex];
      onStrokesChange(strokes.filter((_, i) => i !== strokeIndex));
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'whiteboard-event', interviewId, userId, payload: { phase: 'erase', target: 'stroke', id: target.id } }));
      }
      return;
    }
    // Then text elements (simple bounding box)
    const textIdx = textElements.findIndex(t => x >= t.x && x <= t.x + t.text.length * (t.fontSize * 0.6) && y >= t.y && y <= t.y + t.fontSize);
    if (textIdx >= 0) {
      const target = textElements[textIdx];
      onTextElementsChange(textElements.filter((_, i) => i !== textIdx));
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'whiteboard-event', interviewId, userId, payload: { phase: 'erase', target: 'text', id: target.id } }));
      }
    }
  };

  // Resize canvas to container
  useEffect(() => {
    const resize = () => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      canvas.width = container.clientWidth;
      canvas.height = container.clientHeight;
      ctx.putImageData(img, 0, 0);
      redraw();
    };
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  const startStroke = (x: number, y: number) => {
    if (tool === 'hand') {
      isPanningRef.current = true;
      return;
    }

    if (tool === 'eraser') {
      eraseAt(x, y);
      return;
    }

    if (tool === 'text') {
      if (textInputRef.current) {
        textInputRef.current.style.left = `${x}px`;
        textInputRef.current.style.top = `${y}px`;
        textInputRef.current.style.display = 'block';
        textInputRef.current.focus();
      }
      return;
    }

    const stroke: Stroke = {
      id: `${Date.now()}_${Math.random()}`,
      color,
      width,
      points: [{ x, y }],
      type: tool,
      fill: fill && (tool === 'rectangle' || tool === 'circle'),
    };
    currentStrokeRef.current = stroke;
    startPointRef.current = { x, y };
    onStrokesChange([...strokes, stroke]);
    broadcast('begin', stroke);
  };

  const addPoint = (x: number, y: number) => {
    if (!currentStrokeRef.current || tool === 'text' || tool === 'hand') return;
    
    if (tool === 'draw') {
      currentStrokeRef.current.points.push({ x, y });
    } else {
      // For shapes, update the end point
      currentStrokeRef.current.points = [startPointRef.current!, { x, y }];
    }
    // Keep parent state in sync by replacing the current stroke
    const updated = currentStrokeRef.current;
    onStrokesChange(strokes.map((s) => (s.id === updated.id ? updated : s)));
    redraw();
    broadcast('draw', updated);
  };

  const endStroke = () => {
    if (!currentStrokeRef.current || tool === 'text') return;
    broadcast('end', currentStrokeRef.current);
    currentStrokeRef.current = null;
    startPointRef.current = null;
  };

  const addText = (text: string, x: number, y: number) => {
    if (!text.trim()) return;
    
    const textElement: TextElement = {
      id: `${Date.now()}_${Math.random()}`,
      x,
      y,
      text,
      color,
      fontSize,
      fontFamily,
    };
    
    console.log('Adding local text element:', textElement);
    onTextElementsChange([...textElements, textElement]);
    
    broadcast('text-add', { textElement });
  };

  const broadcast = (phase: 'begin' | 'draw' | 'end' | 'text-add', stroke: Stroke | { textElement: TextElement }) => {
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      console.log('WebSocket not ready for whiteboard broadcast:', ws?.readyState);
      return;
    }
    const payload =
      phase === 'text-add'
        ? { phase, textElement: (stroke as { textElement: TextElement }).textElement }
        : { phase, stroke: stroke as Stroke };
    const message = {
      type: 'whiteboard-event',
      interviewId,
      userId,
      payload,
    };
    console.log('Broadcasting whiteboard event:', message);
    
    try {
      ws.send(JSON.stringify(message));
      console.log('Whiteboard event sent successfully');
    } catch (error) {
      console.error('Error sending whiteboard event:', error);
    }
  };

  const handlePointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = (e.target as HTMLCanvasElement).getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    if (e.type === 'pointerdown') {
      setIsDrawing(true);
      startStroke(x, y);
    } else if (e.type === 'pointermove' && isDrawing) {
      if (tool === 'eraser') {
        eraseAt(x, y);
      } else {
        addPoint(x, y);
      }
    } else if (e.type === 'pointerup' || e.type === 'pointerleave') {
      setIsDrawing(false);
      endStroke();
      isPanningRef.current = false;
    }
  };

  const drawArrow = (ctx: CanvasRenderingContext2D, start: Point, end: Point, color: string, width: number) => {
    const headLength = 15;
    const angle = Math.atan2(end.y - start.y, end.x - start.x);
    
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    
    // Draw the line
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
    
    // Draw the arrow head
    ctx.beginPath();
    ctx.moveTo(end.x, end.y);
    ctx.lineTo(
      end.x - headLength * Math.cos(angle - Math.PI / 6),
      end.y - headLength * Math.sin(angle - Math.PI / 6)
    );
    ctx.moveTo(end.x, end.y);
    ctx.lineTo(
      end.x - headLength * Math.cos(angle + Math.PI / 6),
      end.y - headLength * Math.sin(angle + Math.PI / 6)
    );
    ctx.stroke();
  };

  const redraw = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Draw all strokes
    for (const s of strokes) {
      ctx.strokeStyle = s.color;
      ctx.fillStyle = s.color;
      ctx.lineWidth = s.width;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      
      if (s.type === 'draw') {
        // Freehand drawing
        ctx.beginPath();
        for (let i = 0; i < s.points.length; i++) {
          const p = s.points[i];
          if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
      } else if (s.type === 'line' && s.points.length >= 2) {
        // Straight line
        ctx.beginPath();
        ctx.moveTo(s.points[0].x, s.points[0].y);
        ctx.lineTo(s.points[1].x, s.points[1].y);
        ctx.stroke();
      } else if (s.type === 'arrow' && s.points.length >= 2) {
        // Arrow
        drawArrow(ctx, s.points[0], s.points[1], s.color, s.width);
      } else if (s.type === 'rectangle' && s.points.length >= 2) {
        // Rectangle
        const [start, end] = s.points;
        const width = end.x - start.x;
        const height = end.y - start.y;
        if (s.fill) {
          ctx.fillRect(start.x, start.y, width, height);
        } else {
          ctx.strokeRect(start.x, start.y, width, height);
        }
      } else if (s.type === 'circle' && s.points.length >= 2) {
        // Circle
        const [start, end] = s.points;
        const radius = Math.sqrt(Math.pow(end.x - start.x, 2) + Math.pow(end.y - start.y, 2));
        ctx.beginPath();
        ctx.arc(start.x, start.y, radius, 0, 2 * Math.PI);
        if (s.fill) {
          ctx.fill();
        } else {
          ctx.stroke();
        }
      }
    }
    
    // Draw text elements
    for (const textEl of textElements) {
      ctx.fillStyle = textEl.color;
      ctx.font = `${textEl.fontSize}px ${textEl.fontFamily}`;
      ctx.textBaseline = 'top';
      ctx.textAlign = 'left';
      ctx.fillText(textEl.text, Math.round(textEl.x), Math.round(textEl.y));
    }
  };

  useEffect(() => { redraw(); }, [strokes, textElements]);

  // Handle remote events via window event bus
  useEffect(() => {
    console.log('Setting up whiteboard remote event listener');
    const handler = (e: any) => {
      console.log('Received whiteboard remote event:', e.detail);
      
      const { phase, stroke, textElement } = e.detail || {};
      
      if (phase === 'text-add' && textElement) {
        console.log('Adding remote text element:', textElement);
        onTextElementsChange([...textElements, textElement]);
        return;
      }
      
      if (!stroke || !stroke.id) {
        console.log('No valid stroke found in remote event');
        return;
      }
      
      if (phase === 'begin') {
        console.log('Adding remote stroke:', stroke);
        onStrokesChange([...strokes, stroke]);
      } else if (phase === 'draw') {
        console.log('Updating remote stroke:', stroke);
        onStrokesChange(strokes.map((s: Stroke) => (s.id === stroke.id ? stroke : s)));
      } else if (phase === 'end') {
        console.log('Remote stroke ended');
      } else if (phase === 'erase') {
        if (e.detail.target === 'stroke') {
          onStrokesChange(strokes.filter((s: Stroke) => s.id !== e.detail.id));
        } else if (e.detail.target === 'text') {
          onTextElementsChange(textElements.filter((t) => t.id !== e.detail.id));
        }
      } else if (phase === 'clear') {
        console.log('Clearing whiteboard from remote');
        onStrokesChange([]);
        onTextElementsChange([]);
      } else {
        console.log('Unknown phase:', phase);
      }
    };
    window.addEventListener('whiteboard-remote', handler as any);
    return () => {
      console.log('Cleaning up whiteboard remote event listener');
      window.removeEventListener('whiteboard-remote', handler as any);
    };
  }, [strokes, textElements, onStrokesChange, onTextElementsChange]);

  const clearBoard = () => {
    onStrokesChange([]);
    onTextElementsChange([]);
    redraw();
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        type: 'whiteboard-event',
        interviewId,
        userId,
        payload: { phase: 'clear', stroke: { id: 'clear', color: '#000', width: 0, points: [], type: 'draw' } }
      }));
    }
  };

  const handleTextSubmit = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && textInputRef.current) {
      const x = parseFloat(textInputRef.current.style.left || '0');
      const y = parseFloat(textInputRef.current.style.top || '0');
      console.log('Submitting text:', textInputRef.current.value, 'at', { x, y });
      addText(textInputRef.current.value, x, y);
      textInputRef.current.value = '';
      textInputRef.current.style.display = 'none';
    }
  };

  const tools = [
    { id: 'hand', icon: '✋', name: 'Hand' },
    { id: 'draw', icon: '✏️', name: 'Draw' },
    { id: 'line', icon: '📏', name: 'Line' },
    { id: 'arrow', icon: '➡️', name: 'Arrow' },
    { id: 'rectangle', icon: '⬜', name: 'Rectangle' },
    { id: 'circle', icon: '⭕', name: 'Circle' },
    { id: 'text', icon: 'T', name: 'Text' },
    { id: 'eraser', icon: '🧽', name: 'Eraser' },
  ];

  const colors = [
    '#1e40af', '#dc2626', '#059669', '#d97706', '#7c3aed', '#ec4899',
    '#000000', '#6b7280', '#ffffff'
  ];

  return (
    <div className="h-full w-full flex flex-col bg-white rounded-lg overflow-hidden border border-gray-200">
      {/* Toolbar */}
      <div className="bg-gray-50 px-4 py-3 border-b overflow-x-auto">
        <div className="flex items-center justify-between min-w-max gap-4">
          <div className="flex items-center gap-4 whitespace-nowrap">
          {/* Tools */}
          <div className="flex items-center gap-1 bg-white rounded-lg p-1 border shadow-sm">
            {tools.map((t) => (
              <button
                key={t.id}
                onClick={() => setTool(t.id as any)}
                className={`p-2 rounded text-sm transition-colors ${
                  tool === t.id 
                    ? 'bg-blue-100 text-blue-600 shadow-sm' 
                    : 'hover:bg-gray-100 text-gray-600'
                }`}
                title={t.name}
              >
                {t.icon}
              </button>
            ))}
          </div>
          
          {/* Color picker */}
          <div className="flex items-center gap-2">
            <label className="text-xs text-gray-700 font-medium">Color</label>
            <div className="flex items-center gap-1">
              {colors.map((c) => (
                <button
                  key={c}
                  onClick={() => setColor(c)}
                  className={`w-6 h-6 rounded border-2 transition-all ${
                    color === c ? 'border-gray-800 scale-110' : 'border-gray-300 hover:scale-105'
                  }`}
                  style={{ backgroundColor: c }}
                  title={c}
                />
              ))}
              <button
                onClick={() => setShowColorPicker(!showColorPicker)}
                className="w-6 h-6 rounded border-2 border-gray-300 bg-gradient-to-r from-red-500 via-yellow-500 to-purple-500"
                title="Custom color"
              />
            </div>
            {showColorPicker && (
              <input 
                type="color" 
                value={color} 
                onChange={(e) => setColor(e.target.value)}
                className="w-8 h-8 rounded border"
              />
            )}
          </div>
          </div>
          
          {/* Width slider */}
          <div className="flex items-center gap-2">
            <label className="text-xs text-gray-700 font-medium">Width</label>
            <input 
              type="range" 
              min={1} 
              max={20} 
              value={width} 
              onChange={(e) => setWidth(parseInt(e.target.value))}
              className="w-20"
            />
            <span className="text-xs text-gray-600 w-8">{width}px</span>
          </div>
          
          {/* Fill toggle for shapes */}
          {(tool === 'rectangle' || tool === 'circle') && (
            <div className="flex items-center gap-2">
              <label className="text-xs text-gray-700 font-medium">Fill</label>
              <button
                onClick={() => setFill(!fill)}
                className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
                  fill 
                    ? 'bg-blue-100 text-blue-600' 
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {fill ? 'On' : 'Off'}
              </button>
            </div>
          )}
          
          {/* Font controls for text */}
          {tool === 'text' && (
            <>
              <div className="flex items-center gap-2">
                <label className="text-xs text-gray-700 font-medium">Font</label>
                <select
                  value={fontFamily}
                  onChange={(e) => setFontFamily(e.target.value)}
                  className="text-xs border rounded px-2 py-1"
                >
                  <option value="Arial">Arial</option>
                  <option value="Helvetica">Helvetica</option>
                  <option value="Times New Roman">Times New Roman</option>
                  <option value="Courier New">Courier New</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <label className="text-xs text-gray-700 font-medium">Size</label>
                <input 
                  type="range" 
                  min={12} 
                  max={48} 
                  value={fontSize} 
                  onChange={(e) => setFontSize(parseInt(e.target.value))}
                  className="w-20"
                />
                <span className="text-xs text-gray-600 w-8">{fontSize}px</span>
              </div>
            </>
          )}
        </div>
        
        <div className="flex items-center gap-2 flex-shrink-0">
          <button 
            onClick={() => {
              console.log('Testing WebSocket connection...');
              if (ws && ws.readyState === WebSocket.OPEN) {
                const testMessage = {
                  type: 'whiteboard-event',
                  interviewId,
                  userId,
                  payload: { 
                    phase: 'test', 
                    stroke: { id: 'test', color: '#000', width: 1, points: [], type: 'draw' } 
                  }
                };
                console.log('Sending test message:', testMessage);
                ws.send(JSON.stringify(testMessage));
              } else {
                console.log('WebSocket not ready for test');
              }
            }}
            className="text-xs bg-blue-100 hover:bg-blue-200 text-blue-700 px-3 py-1 rounded font-medium"
          >
            Test WS
          </button>
          <button 
            onClick={clearBoard} 
            className="text-xs bg-red-100 hover:bg-red-200 text-red-700 px-3 py-1 rounded font-medium"
          >
            Clear All
          </button>
        </div>
      </div>
      
      {/* Canvas */}
      <div ref={containerRef} className="flex-1 relative bg-gray-50">
        <canvas
          ref={canvasRef}
          className={`w-full h-full touch-none ${tool === 'hand' ? 'cursor-grab' : tool === 'eraser' ? 'cursor-cell' : 'cursor-crosshair'}`}
          onPointerDown={handlePointer}
          onPointerMove={handlePointer}
          onPointerUp={handlePointer}
          onPointerLeave={handlePointer}
        />
        
        {/* Text input overlay */}
        <input
          ref={textInputRef}
          type="text"
          className="absolute hidden bg-transparent border-none outline-none text-black px-1 py-0.5 rounded"
          style={{ 
            fontSize: `${fontSize}px`,
            color: color,
            fontFamily: fontFamily
          }}
          onKeyDown={handleTextSubmit}
          onBlur={() => {
            if (!textInputRef.current) return;
            const value = textInputRef.current.value;
            const x = parseFloat(textInputRef.current.style.left || '0');
            const y = parseFloat(textInputRef.current.style.top || '0');
            if (value && value.trim().length > 0) {
              addText(value, x, y);
            }
            textInputRef.current.value = '';
            textInputRef.current.style.display = 'none';
          }}
        />
      </div>
    </div>
  );
}


