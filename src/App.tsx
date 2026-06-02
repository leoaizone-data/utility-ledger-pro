import React, { useState, useEffect, useMemo } from 'react';
import { Calculator, Database, BookOpen, Download, Upload, AlertCircle, CheckCircle, Search, Info, Copy, FileSpreadsheet, ShieldCheck, ShieldAlert, ListTree, Trash2 } from 'lucide-react';
import { loadOffsets, saveOffsets, exportOffsets, OffsetData } from './utils/storage';

type Tab = 'calculator' | 'batch' | 'learn' | 'database';

function App() {
  const [activeTab, setActiveTab] = useState<Tab>('calculator');
  const [offsets, setOffsets] = useState<Record<string, OffsetData>>({});
  const [loading, setLoading] = useState(true);  // NEW: loading state
  
  // Calculator State
  const [csInput, setCsInput] = useState('');
  const [calcResult, setCalcResult] = useState<{ acNo?: string; error?: string } | null>(null);
  const [copied, setCopied] = useState(false);

  // Learning State
  const [learnCs, setLearnCs] = useState('');
  const [learnAc, setLearnAc] = useState('');
  const [learnResult, setLearnResult] = useState<{ success?: string; error?: string } | null>(null);

  // Batch State
  const [batchFile, setBatchFile] = useState<File | null>(null);
  const [batchResults, setBatchResults] = useState<string>('');
  const [batchProcessing, setBatchProcessing] = useState(false);

  // Database State
  const [searchQuery, setSearchQuery] = useState('');
  const [groupView, setGroupView] = useState(false);
  const [selectedRange, setSelectedRange] = useState<string | null>(null);

  // Load offsets from Supabase when component mounts
  useEffect(() => {
    async function fetchOffsets() {
      setLoading(true);
      const data = await loadOffsets();
      setOffsets(data);
      setLoading(false);
    }
    fetchOffsets();
  }, []);

  // Async save wrapper
  const handleSaveOffsets = async (newOffsets: Record<string, OffsetData>) => {
    setOffsets(newOffsets);
    await saveOffsets(newOffsets);
  };

  const handleDeleteOffset = async (prefixToDelete: string) => {
    if (window.confirm(`Are you sure you want to delete the rule for prefix ${prefixToDelete}?`)) {
      const newOffsets = { ...offsets };
      delete newOffsets[prefixToDelete];
      await handleSaveOffsets(newOffsets);
      if (selectedRange === prefixToDelete) setSelectedRange(null);
    }
  };

  const updateRange = (data: OffsetData, cs: string): OffsetData => {
    const newData = { ...data };
    try {
      const csBig = BigInt(cs);
      if (!newData.lowestCs || csBig < BigInt(newData.lowestCs)) {
        newData.lowestCs = cs;
      }
      if (!newData.highestCs || csBig > BigInt(newData.highestCs)) {
        newData.highestCs = cs;
      }
    } catch (e) {
      // ignore bigInt parse errors
    }
    return newData;
  };

  const isValidCs = (cs: string) => {
    return cs.length === 12 && cs.startsWith('91') && /^\d+$/.test(cs);
  };

  const handleCalculate = async () => {
    if (!isValidCs(csInput)) {
      setCalcResult({ error: "Invalid CS Number. Must be 12 digits and start with '91'." });
      return;
    }
    
    const prefix = csInput.substring(0, 10);
    const offsetData = offsets[prefix];
    
    if (!offsetData) {
      setCalcResult({ error: `No offset found for prefix ${prefix}. Please use the Learning Module.` });
      return;
    }

    try {
      const csBig = BigInt(csInput);
      const offsetBig = BigInt(offsetData.offset);
      const acBig = csBig - offsetBig;
      setCalcResult({ acNo: acBig.toString() });
      setCopied(false);

      // Update range silently
      const newOffsets = { ...offsets };
      newOffsets[prefix] = updateRange(offsetData, csInput);
      await handleSaveOffsets(newOffsets);
    } catch (e) {
      setCalcResult({ error: 'Calculation error. Please check your inputs.' });
    }
  };

  const handleLearn = async () => {
    if (!isValidCs(learnCs)) {
      setLearnResult({ error: "Invalid CS Number. Must be 12 digits and start with '91'." });
      return;
    }
    if (!learnAc || !/^\d+$/.test(learnAc)) {
      setLearnResult({ error: 'Valid AC Number is required.' });
      return;
    }

    try {
      const csBig = BigInt(learnCs);
      const acBig = BigInt(learnAc);
      const offsetBig = csBig - acBig;
      const offsetStr = offsetBig.toString();
      const prefix = learnCs.substring(0, 10);
      
      const existing = offsets[prefix];
      let newData: OffsetData;

      if (existing) {
        if (existing.offset !== offsetStr) {
          setLearnResult({ error: `Mismatch! Existing offset for this prefix is ${existing.offset}. You calculated ${offsetStr}.` });
          return;
        }
        
        // Match found! Let's update verification
        newData = { ...existing };
        if (!newData.knownCs.includes(learnCs)) {
          newData.knownCs = [...newData.knownCs, learnCs];
        }
        if (newData.knownCs.length >= 2) {
          newData.verified = true;
        }
      } else {
        // New offset
        newData = {
          offset: offsetStr,
          verified: false,
          knownCs: [learnCs]
        };
      }

      newData = updateRange(newData, learnCs);
      
      const newOffsets = { ...offsets, [prefix]: newData };
      await handleSaveOffsets(newOffsets);
      
      const status = newData.verified ? 'Verified ✅' : 'Unverified ⏳ (Needs 1 more matching pair)';
      setLearnResult({ success: `Learned Offset: ${offsetStr}. Status: ${status}` });
      setLearnCs('');
      setLearnAc('');
    } catch (e) {
      setLearnResult({ error: 'Calculation error.' });
    }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleImportJSON = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (typeof json === 'object' && json !== null) {
          const merged = { ...offsets, ...json };
          await handleSaveOffsets(merged);
          alert('Data imported successfully!');
        }
      } catch (err) {
        alert('Invalid JSON file format.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const processBatchCSV = async () => {
    if (!batchFile) return;
    setBatchProcessing(true);
    
    try {
      const text = await batchFile.text();
      const lines = text.split('\n');
      let csvOutput = "CS_NUMBER,AC_NUMBER,STATUS\n";
      
      const currentOffsets = { ...offsets };
      let changed = false;

      lines.forEach(line => {
        const cleanLine = line.trim().replace(/,/g, '');
        const match = cleanLine.match(/91\d{10}/);
        
        if (match) {
          const cs = match[0];
          const prefix = cs.substring(0, 10);
          const data = currentOffsets[prefix];
          
          if (data) {
            try {
              const ac = (BigInt(cs) - BigInt(data.offset)).toString();
              csvOutput += `${cs},${ac},SUCCESS\n`;
              currentOffsets[prefix] = updateRange(data, cs);
              changed = true;
            } catch (e) {
              csvOutput += `${cs},,MATH_ERROR\n`;
            }
          } else {
            csvOutput += `${cs},,NO_OFFSET_FOUND\n`;
          }
        }
      });

      if (changed) await handleSaveOffsets(currentOffsets);

      const blob = new Blob([csvOutput], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Utility_Ledger_Batch_${new Date().getTime()}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      setBatchResults(`Successfully processed and downloaded results.`);
    } catch (e) {
      setBatchResults(`Error processing file: ${e}`);
    } finally {
      setBatchProcessing(false);
      setBatchFile(null);
    }
  };

  const filteredOffsets = useMemo(() => {
    return Object.entries(offsets).filter(([prefix, data]) => 
      prefix.includes(searchQuery) || data.offset.includes(searchQuery)
    );
  }, [offsets, searchQuery]);

  const groupedOffsets = useMemo(() => {
    const groups: Record<string, string[]> = {};
    filteredOffsets.forEach(([prefix, data]) => {
      if (!groups[data.offset]) groups[data.offset] = [];
      groups[data.offset].push(prefix);
    });
    return Object.entries(groups).sort((a, b) => b[1].length - a[1].length);
  }, [filteredOffsets]);

  // Show loading screen while fetching from Supabase
  if (loading) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-400">Loading offsets from cloud...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 font-sans selection:bg-blue-500/30 pb-20 sm:pb-0">
      {/* Header */}
      <header className="bg-gray-950 border-b border-gray-800 sticky top-0 z-20 shadow-lg shadow-black/20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="bg-gradient-to-br from-blue-600 to-indigo-700 p-2 rounded-lg shadow-lg shadow-blue-900/50">
              <Database className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-indigo-300">
              Utility Ledger Pro
            </h1>
          </div>
          <div className="hidden sm:flex space-x-1 bg-gray-900 p-1 rounded-xl border border-gray-800 shadow-inner">
            <TabButton active={activeTab === 'calculator'} onClick={() => setActiveTab('calculator')} icon={<Calculator size={18}/>} text="Calc" />
            <TabButton active={activeTab === 'batch'} onClick={() => setActiveTab('batch')} icon={<FileSpreadsheet size={18}/>} text="Batch" />
            <TabButton active={activeTab === 'learn'} onClick={() => setActiveTab('learn')} icon={<BookOpen size={18}/>} text="Learn" />
            <TabButton active={activeTab === 'database'} onClick={() => setActiveTab('database')} icon={<Database size={18}/>} text="Data" />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Calculator Tab */}
        {activeTab === 'calculator' && (
          <div className="max-w-md mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="bg-gray-800 rounded-2xl p-6 border border-gray-700 shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none"></div>
              
              <h2 className="text-2xl font-semibold mb-6 flex items-center text-blue-400">
                <Calculator className="mr-2" /> Single AC Calculator
              </h2>
              
              <div className="space-y-5">
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-1">CS NUMBER (12 Digits, Starts w/ 91)</label>
                  <input 
                    type="text" 
                    maxLength={12}
                    className="w-full bg-gray-900/80 border border-gray-700 rounded-xl px-4 py-3 text-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all font-mono tracking-widest text-white shadow-inner"
                    placeholder="91.........."
                    value={csInput}
                    onChange={(e) => setCsInput(e.target.value.replace(/\D/g, ''))}
                  />
                  <div className="mt-2 flex justify-between items-center text-xs">
                    <span className="text-gray-500">
                      Prefix: <span className="text-gray-300 font-mono bg-gray-900 px-1 py-0.5 rounded">{csInput.substring(0, 10) || '----------'}</span>
                    </span>
                    <span className={`${csInput.length === 12 ? 'text-green-400' : 'text-gray-500'}`}>{csInput.length}/12</span>
                  </div>
                </div>

                <button 
                  onClick={handleCalculate}
                  className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold py-4 rounded-xl transition-all shadow-lg shadow-blue-900/50 active:scale-[0.98] flex items-center justify-center"
                >
                  <Calculator className="mr-2" size={20} /> Calculate AC Number
                </button>
              </div>

              {calcResult && (
                <div className={`mt-6 p-4 rounded-xl border backdrop-blur-sm ${calcResult.error ? 'bg-red-950/40 border-red-900/50' : 'bg-green-950/40 border-green-900/50'}`}>
                  {calcResult.error ? (
                    <div className="flex items-start text-red-400 space-x-2">
                      <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                      <p className="text-sm">{calcResult.error}</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <p className="text-sm text-green-400 font-medium flex items-center">
                          <CheckCircle className="w-4 h-4 mr-1" /> Calculation Success
                        </p>
                        <button 
                          onClick={() => handleCopy(calcResult.acNo!)}
                          className="flex items-center text-xs bg-gray-900 hover:bg-gray-700 text-gray-300 px-2 py-1 rounded border border-gray-700 transition-colors"
                        >
                          {copied ? <CheckCircle className="w-3 h-3 mr-1 text-green-400" /> : <Copy className="w-3 h-3 mr-1" />}
                          {copied ? 'Copied!' : 'Copy'}
                        </button>
                      </div>
                      <div className="text-3xl font-bold font-mono tracking-wider text-white bg-black/40 p-3 rounded-lg border border-gray-800 text-center shadow-inner break-all">
                        {calcResult.acNo}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Batch Tab */}
        {activeTab === 'batch' && (
          <div className="max-w-md mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="bg-gray-800 rounded-2xl p-6 border border-gray-700 shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/10 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none"></div>
              
              <h2 className="text-2xl font-semibold mb-6 flex items-center text-emerald-400">
                <FileSpreadsheet className="mr-2" /> Batch Processing
              </h2>

              <div className="text-sm text-gray-400 mb-6 space-y-3">
                <p>Upload a CSV file containing CS numbers. The system will process all valid 12-digit numbers starting with "91" and generate a downloadable results file.</p>
                <div className="bg-gray-900/50 p-3 rounded-lg border border-gray-700">
                  <strong className="text-gray-300 block mb-1 text-xs uppercase tracking-wider">Expected Format:</strong>
                  <p className="text-xs mb-2">A simple list with one CS number per line, or any CSV containing CS numbers. The system automatically extracts valid numbers.</p>
                  <code className="block bg-black/50 p-2 rounded text-xs text-emerald-400 font-mono">911225220201<br/>911225220202<br/>911225220203</code>
                </div>
              </div>

              <div className="space-y-4">
                <div className="border-2 border-dashed border-gray-600 rounded-xl p-8 text-center bg-gray-900/50 hover:bg-gray-900 hover:border-emerald-500 transition-all group cursor-pointer relative">
                  <input 
                    type="file" 
                    accept=".csv,.txt"
                    onChange={(e) => setBatchFile(e.target.files?.[0] || null)}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                  <Upload className="mx-auto h-12 w-12 text-gray-500 group-hover:text-emerald-400 transition-colors mb-3" />
                  <p className="text-sm font-medium text-gray-300">
                    {batchFile ? batchFile.name : "Click or drag CSV file here"}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">.csv or .txt files only</p>
                </div>

                <button 
                  onClick={processBatchCSV}
                  disabled={!batchFile || batchProcessing}
                  className="w-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-4 rounded-xl transition-all shadow-lg shadow-emerald-900/50 flex items-center justify-center"
                >
                  {batchProcessing ? (
                    <span className="flex items-center"><div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2"></div> Processing...</span>
                  ) : (
                    <span className="flex items-center"><Download className="mr-2" size={20} /> Download Results</span>
                  )}
                </button>

                {batchResults && (
                  <div className="p-3 bg-gray-900 border border-gray-700 rounded-lg text-sm text-center text-emerald-400">
                    {batchResults}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Learn Tab */}
        {activeTab === 'learn' && (
          <div className="max-w-md mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="bg-gray-800 rounded-2xl p-6 border border-gray-700 shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/10 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none"></div>
              
              <h2 className="text-2xl font-semibold mb-6 flex items-center text-purple-400">
                <BookOpen className="mr-2" /> Learning Module
              </h2>
              
              <div className="bg-purple-900/20 border border-purple-900/50 rounded-lg p-3 mb-6 text-xs text-purple-200 flex items-start">
                <ShieldCheck className="w-5 h-5 text-purple-400 mr-2 flex-shrink-0" />
                <p><strong>Smart-Lock Logic:</strong> New offsets are saved as "Unverified". Enter a second matching pair for the same prefix to upgrade it to "Verified".</p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-1">CS NUMBER (Starts w/ 91)</label>
                  <input 
                    type="text" 
                    maxLength={12}
                    className="w-full bg-gray-900/80 border border-gray-700 rounded-xl px-4 py-3 text-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all font-mono tracking-widest text-white"
                    placeholder="91.........."
                    value={learnCs}
                    onChange={(e) => setLearnCs(e.target.value.replace(/\D/g, ''))}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-1">AC NUMBER</label>
                  <input 
                    type="text" 
                    className="w-full bg-gray-900/80 border border-gray-700 rounded-xl px-4 py-3 text-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all font-mono tracking-widest text-white"
                    placeholder="Enter corresponding AC..."
                    value={learnAc}
                    onChange={(e) => setLearnAc(e.target.value.replace(/\D/g, ''))}
                  />
                </div>

                <button 
                  onClick={handleLearn}
                  className="w-full bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-500 hover:to-fuchsia-500 text-white font-bold py-4 rounded-xl transition-all shadow-lg shadow-purple-900/50 mt-2 flex justify-center items-center"
                >
                  <BookOpen className="mr-2" size={20} /> Calculate & Learn Offset
                </button>
              </div>

              {learnResult && (
                <div className={`mt-6 p-4 rounded-xl border backdrop-blur-sm ${learnResult.error ? 'bg-red-950/40 border-red-900/50' : 'bg-green-950/40 border-green-900/50'}`}>
                  {learnResult.error ? (
                    <div className="flex items-start text-red-400 space-x-2 text-sm">
                      <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                      <p>{learnResult.error}</p>
                    </div>
                  ) : (
                    <div className="flex items-start text-green-400 space-x-2 text-sm">
                      <CheckCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                      <p>{learnResult.success}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Database Tab */}
        {activeTab === 'database' && (
          <div className="max-w-5xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-semibold flex items-center text-cyan-400">
                  <Database className="mr-2" /> Database Dashboard
                </h2>
                <p className="text-sm text-gray-400 mt-1">Total rules stored: {Object.keys(offsets).length}</p>
              </div>
              
              <div className="flex flex-wrap gap-2">
                <button 
                  onClick={() => setGroupView(!groupView)}
                  className={`flex items-center px-3 py-2 border rounded-lg text-sm font-medium transition-colors ${groupView ? 'bg-cyan-900/30 border-cyan-500/50 text-cyan-300' : 'bg-gray-800 border-gray-700 text-gray-300 hover:bg-gray-700'}`}
                >
                  <ListTree size={16} className="mr-2" /> {groupView ? 'List View' : 'Group View'}
                </button>
                <div className="w-px h-8 bg-gray-700 hidden sm:block mx-1"></div>
                <button 
                  onClick={() => exportOffsets(offsets)}
                  className="flex items-center px-3 py-2 bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-lg text-sm font-medium text-gray-300 transition-colors"
                >
                  <Download size={16} className="mr-2 text-blue-400" /> Export
                </button>
                <label className="flex items-center px-3 py-2 bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-lg text-sm font-medium text-gray-300 cursor-pointer transition-colors">
                  <Upload size={16} className="mr-2 text-emerald-400" /> Import
                  <input type="file" accept=".json" className="hidden" onChange={handleImportJSON} />
                </label>
              </div>
            </div>

            <div className="bg-gray-800 rounded-2xl border border-gray-700 shadow-2xl overflow-hidden flex flex-col">
              <div className="p-4 border-b border-gray-700 bg-gray-900/50">
                <div className="relative max-w-md">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500" size={18} />
                  <input 
                    type="text" 
                    placeholder="Search prefixes or offsets..." 
                    className="w-full bg-gray-950 border border-gray-700 rounded-lg pl-10 pr-4 py-2 text-sm focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 transition-all text-white"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                {groupView ? (
                  <table className="w-full text-left text-sm">
                    <thead className="bg-gray-900/80 text-gray-400 text-xs uppercase tracking-wider">
                      <tr>
                        <th className="px-6 py-4 font-medium">Offset Value</th>
                        <th className="px-6 py-4 font-medium">Linked Prefixes ({groupedOffsets.length} Groups)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-800">
                      {groupedOffsets.map(([offset, prefixes]) => (
                        <tr key={offset} className="hover:bg-gray-700/20 transition-colors">
                          <td className="px-6 py-4 font-mono text-cyan-400 font-medium">{offset}</td>
                          <td className="px-6 py-4">
                            <div className="flex flex-wrap gap-2">
                              {prefixes.map(p => (
                                <span key={p} className="group/badge px-2 py-1 bg-gray-900 border border-gray-700 rounded text-gray-300 font-mono text-xs flex items-center">
                                  {p}
                                  {offsets[p].verified ? <ShieldCheck className="w-3 h-3 ml-1 text-green-500" /> : <ShieldAlert className="w-3 h-3 ml-1 text-yellow-500" />}
                                  <button 
                                    onClick={(e) => { e.stopPropagation(); handleDeleteOffset(p); }} 
                                    className="ml-2 text-gray-500 hover:text-red-400 hidden group-hover/badge:block"
                                    title="Delete Prefix"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </span>
                              ))}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead className="bg-gray-900/80 text-gray-400 text-xs uppercase tracking-wider">
                      <tr>
                        <th className="px-6 py-4 font-medium">10-Digit Prefix</th>
                        <th className="px-6 py-4 font-medium">Status</th>
                        <th className="px-6 py-4 font-medium">Offset Value</th>
                        <th className="px-6 py-4 font-medium hidden sm:table-cell">Sequence Coverage</th>
                        <th className="px-6 py-4 font-medium text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-800">
                      {filteredOffsets.length > 0 ? (
                        filteredOffsets.map(([prefix, data]) => (
                          <React.Fragment key={prefix}>
                            <tr 
                              className="hover:bg-gray-700/30 transition-colors cursor-pointer group"
                              onClick={() => setSelectedRange(selectedRange === prefix ? null : prefix)}
                            >
                              <td className="px-6 py-4 font-mono text-gray-200 group-hover:text-cyan-400 transition-colors">{prefix}</td>
                              <td className="px-6 py-4">
                                {data.verified ? (
                                  <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-500/10 text-green-400 border border-green-500/20">
                                    <ShieldCheck className="w-3 h-3 mr-1" /> Verified
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-yellow-500/10 text-yellow-400 border border-yellow-500/20">
                                    <ShieldAlert className="w-3 h-3 mr-1" /> Unverified
                                  </span>
                                )}
                              </td>
                              <td className="px-6 py-4 font-mono text-gray-400">{data.offset}</td>
                              <td className="px-6 py-4 hidden sm:table-cell text-gray-500 text-xs">
                                {data.lowestCs && data.highestCs ? (
                                  <div className="flex items-center space-x-2">
                                    <span>...{data.lowestCs.slice(-2)}</span>
                                    <div className="w-8 h-1 bg-gray-700 rounded-full">
                                      <div className="h-full bg-cyan-500/50 rounded-full w-full"></div>
                                    </div>
                                    <span>...{data.highestCs.slice(-2)}</span>
                                  </div>
                                ) : 'No data recorded'}
                              </td>
                              <td className="px-6 py-4 text-right">
                                <button
                                  onClick={(e) => { e.stopPropagation(); handleDeleteOffset(prefix); }}
                                  className="text-gray-500 hover:text-red-400 p-2 hover:bg-red-400/10 rounded transition-colors"
                                  title="Delete Offset"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                            {selectedRange === prefix && (
                              <tr className="bg-gray-900/90">
                                <td colSpan={5} className="px-6 py-4 border-t border-gray-800">
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                                    <div className="bg-black/30 p-4 rounded-xl border border-gray-800">
                                      <h4 className="text-gray-400 font-medium mb-3 flex items-center"><Info className="w-4 h-4 mr-2 text-cyan-400" /> Working Range Limit</h4>
                                      <p className="text-gray-300 mb-2">Theoretical capacity bounds for this prefix:</p>
                                      <div className="flex items-center space-x-3 font-mono text-xs">
                                        <span className="bg-gray-800 px-2 py-1 rounded text-cyan-300 border border-gray-700">{prefix}00</span>
                                        <span className="text-gray-500">→</span>
                                        <span className="bg-gray-800 px-2 py-1 rounded text-cyan-300 border border-gray-700">{prefix}99</span>
                                      </div>
                                    </div>
                                    
                                    <div className="bg-black/30 p-4 rounded-xl border border-gray-800">
                                      <h4 className="text-gray-400 font-medium mb-3 flex items-center"><Database className="w-4 h-4 mr-2 text-blue-400" /> Discovered Sequence Range</h4>
                                      <p className="text-gray-300 mb-2">Actual historical queries processed:</p>
                                      <div className="flex flex-col space-y-2 font-mono text-xs text-gray-400">
                                        <div className="flex justify-between border-b border-gray-800 pb-1">
                                          <span>Lowest CS:</span>
                                          <span className="text-blue-300">{data.lowestCs || 'None'}</span>
                                        </div>
                                        <div className="flex justify-between">
                                          <span>Highest CS:</span>
                                          <span className="text-blue-300">{data.highestCs || 'None'}</span>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={5} className="px-6 py-12 text-center text-gray-500">
                            No records found matching your query.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
            
            <div className="bg-blue-900/20 border border-blue-800/50 rounded-xl p-4 flex items-start space-x-3 text-sm text-blue-200">
              <Info className="text-blue-400 flex-shrink-0 mt-0.5" />
              <div>
                <strong className="text-blue-300 block mb-1">Cloud Sync Active (Supabase)</strong>
                <p className="opacity-80">Your offsets are now stored in the cloud and will sync across all devices. Changes are saved instantly.</p>
              </div>
            </div>
          </div>
        )}
      </main>
      
      {/* Mobile Nav Bar - Fixed Bottom */}
      <div className="sm:hidden fixed bottom-0 left-0 right-0 bg-gray-950 border-t border-gray-800 pb-safe z-30 flex justify-around p-2">
        <TabButton mobile active={activeTab === 'calculator'} onClick={() => setActiveTab('calculator')} icon={<Calculator size={20}/>} text="Calc" />
        <TabButton mobile active={activeTab === 'batch'} onClick={() => setActiveTab('batch')} icon={<FileSpreadsheet size={20}/>} text="Batch" />
        <TabButton mobile active={activeTab === 'learn'} onClick={() => setActiveTab('learn')} icon={<BookOpen size={20}/>} text="Learn" />
        <TabButton mobile active={activeTab === 'database'} onClick={() => setActiveTab('database')} icon={<Database size={20}/>} text="Data" />
      </div>
    </div>
  );
}

function TabButton({ 
  active, 
  onClick, 
  icon, 
  text, 
  mobile = false 
}: { 
  active: boolean; 
  onClick: () => void; 
  icon: React.ReactNode; 
  text: string;
  mobile?: boolean;
}) {
  if (mobile) {
    return (
      <button
        onClick={onClick}
        className={`flex-1 flex flex-col items-center justify-center py-2 px-1 rounded-lg text-[10px] font-medium transition-all ${
          active 
            ? 'text-white' 
            : 'text-gray-500 hover:text-gray-300'
        }`}
      >
        <div className={`mb-1 p-1.5 rounded-full ${active ? 'bg-blue-600/20 text-blue-400' : ''}`}>{icon}</div>
        {text}
      </button>
    );
  }

  return (
    <button
      onClick={onClick}
      className={`flex items-center px-4 py-2 rounded-lg text-sm font-medium transition-all ${
        active 
          ? 'bg-gray-800 text-white shadow-sm ring-1 ring-gray-700' 
          : 'text-gray-400 hover:text-gray-200 hover:bg-gray-800/50'
      }`}
    >
      <div className={`mr-2 ${active ? 'text-blue-400' : ''}`}>{icon}</div>
      {text}
    </button>
  );
}

export default App;