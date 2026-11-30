import React, { useEffect, useRef, useState } from 'react';
import mermaid from 'mermaid';
import { Copy, Check, ZoomIn, ZoomOut, RefreshCw } from 'lucide-react';

mermaid.initialize({
  startOnLoad: false,
  theme: 'neutral',
  securityLevel: 'loose',
  flowchart: {
    useMaxWidth: true,
    htmlLabels: true,
    curve: 'basis'
  }
});

const MermaidViewer = ({ chartCode, id = 'mermaid-chart' }) => {
  const containerRef = useRef(null);
  const [svgContent, setSvgContent] = useState('');
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    let isMounted = true;
    const renderChart = async () => {
      if (!chartCode || !chartCode.trim()) {
        setSvgContent('');
        return;
      }
      setError(null);
      try {
        const uniqueId = `mermaid_${id}_${Math.random().toString(36).substring(2, 9)}`;
        const { svg } = await mermaid.render(uniqueId, chartCode.trim());
        if (isMounted) {
          setSvgContent(svg);
        }
      } catch (err) {
        console.warn('Mermaid rendering error:', err);
        if (isMounted) {
          setError('Could not render diagram visually. Raw Mermaid code available below.');
        }
      }
    };

    renderChart();
    return () => {
      isMounted = false;
    };
  }, [chartCode, id]);

  const handleCopy = () => {
    navigator.clipboard.writeText(chartCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
      {/* Controls Bar */}
      <div className="bg-slate-50 border-b border-slate-200 px-4 py-2 flex items-center justify-between text-xs text-slate-600">
        <span className="font-semibold text-slate-700">Architecture & Workflow Visualizer</span>
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setZoom(z => Math.max(z - 0.15, 0.6))}
            className="p-1 hover:bg-slate-200 rounded text-slate-600"
            title="Zoom Out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono text-[11px]">{Math.round(zoom * 100)}%</span>
          <button
            onClick={() => setZoom(z => Math.min(z + 0.15, 1.8))}
            className="p-1 hover:bg-slate-200 rounded text-slate-600"
            title="Zoom In"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setZoom(1)}
            className="p-1 hover:bg-slate-200 rounded text-slate-600"
            title="Reset Zoom"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          <span className="text-slate-300">|</span>
          <button
            onClick={handleCopy}
            className="flex items-center space-x-1 px-2 py-0.5 bg-white border border-slate-200 hover:bg-slate-100 rounded text-[11px] font-medium text-slate-700"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3 text-slate-500" />}
            <span>{copied ? 'Copied' : 'Copy Code'}</span>
          </button>
        </div>
      </div>

      {/* Diagram Canvas */}
      <div className="p-4 overflow-auto min-h-[220px] max-h-[500px] flex items-center justify-center bg-slate-50/50">
        {error ? (
          <div className="text-center p-4">
            <p className="text-xs text-amber-700 font-medium mb-2">{error}</p>
            <pre className="text-[11px] text-slate-600 bg-white p-3 rounded border border-slate-200 font-mono text-left max-w-lg overflow-x-auto">
              {chartCode}
            </pre>
          </div>
        ) : svgContent ? (
          <div
            ref={containerRef}
            className="transition-transform duration-200 origin-center"
            style={{ transform: `scale(${zoom})` }}
            dangerouslySetInnerHTML={{ __html: svgContent }}
          />
        ) : (
          <p className="text-xs text-slate-400 italic">No diagram source available.</p>
        )}
      </div>
    </div>
  );
};

export default MermaidViewer;
