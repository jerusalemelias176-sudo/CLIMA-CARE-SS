import React, { useState, useEffect } from 'react';
import { db } from './firebase'; 
import { collection, query, orderBy, limit, onSnapshot } from 'firebase/firestore';

export default function App() {
  const [activeHistoryTab, setActiveHistoryTab] = useState('W-1'); 
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [prediction, setPrediction] = useState(null);
  const [dispatchStatus, setDispatchStatus] = useState('idle');
  const [weeklyData, setWeeklyData] = useState(null);
  const [loading, setLoading] = useState(true);

  // EXACT PEDIATRIC MALARIA PROTOCOLS - NO SUMMARIZATION
  const solutionPlans = {
    HIGH: {
      note: "Climate conditions indicate imminent high transmission risk with potential surge of severe malaria among children under 5.",
      actions: [
        "Activate emergency pediatric malaria response protocols",
        "Prioritize immediate protection of under-5 children in high-risk communities",
        "Conduct urgent Indoor Residual Spraying (IRS) in vulnerable households",
        "Deploy rapid response outreach teams for active pediatric case detection",
        "Increase emergency stocks of pediatric antimalarial drugs, IV fluids, blood products, and rapid diagnostic kits",
        "Strengthen referral systems for severe pediatric malaria",
        "Issue urgent caregiver alerts emphasizing immediate medical evaluation for fever, vomiting, lethargy, or convulsions",
        "Implement intensified daily monitoring of under-5 malaria admissions and deaths"
      ],
      objective: "Prevent severe pediatric malaria, hospital overload, neurological complications, and child mortality."
    },
    MEDIUM: {
      note: "Environmental conditions are becoming increasingly favorable for malaria transmission in vulnerable children.",
      actions: [
        "Intensify active surveillance of under-5 fever cases",
        "Alert pediatric and community health teams in high-risk kebeles",
        "Increase targeted bed-net reinforcement campaigns for households with young children",
        "Prepare pediatric treatment supplies and emergency referral pathways",
        "Expand community awareness focusing on early care-seeking for febrile children",
        "Begin targeted environmental mosquito control near residential areas"
      ],
      objective: "Detect and interrupt pediatric transmission early before severe case escalation."
    },
    LOW: {
      note: "Current climate conditions show low probability of major malaria transmission among children under 5.",
      actions: [
        "Continue routine screening of febrile under-5 children",
        "Reinforce proper nightly use of insecticide-treated bed nets for children",
        "Maintain pediatric malaria drug and rapid diagnostic test availability",
        "Continue caregiver education on early malaria symptoms",
        "Monitor weekly trends in under-5 malaria cases"
      ],
      objective: "Maintain child protection and prevent unnoticed transmission increase."
    }
  };

  useEffect(() => {
    const q = query(collection(db, 'climate_data'), orderBy('timestamp', 'desc'), limit(1));
    const unsub = onSnapshot(q, (snap) => {
      if (!snap.empty) {
        setWeeklyData(snap.docs[0].data());
        setLoading(false);
      }
    });
    return () => unsub();
  }, []);

  // HELPER: CALCULATE DATE RANGE FOR LAG WEEKS
  const getWeekRange = (lagIndex) => {
    if (!weeklyData?.timestamp) return "Calculating Range...";
    
    // Base sync date (Sunday Midnight)
    const syncDate = weeklyData.timestamp.toDate(); 
    const weekNum = parseInt(lagIndex.split('-')[1]); 

    // End of that specific lag week
    const endDate = new Date(syncDate);
    endDate.setDate(syncDate.getDate() - (weekNum - 1) * 7);
    
    // Start of that specific lag week
    const startDate = new Date(endDate);
    startDate.setDate(endDate.getDate() - 6);

    const options = { day: '2-digit', month: 'short', year: 'numeric' };
    return `${startDate.toLocaleDateString('en-GB', options)} - ${endDate.toLocaleDateString('en-GB', options)}`;
  };

  const handleDispatch = () => {
    setDispatchStatus('sending');
    setTimeout(() => {
      setDispatchStatus('sent');
      setTimeout(() => setDispatchStatus('idle'), 3000);
    }, 1200);
  };

  const runPrediction = () => {
    if (!weeklyData) return;
    setIsAnalyzing(true);
    setTimeout(() => {
      const lags = ['W-1', 'W-2', 'W-3', 'W-4', 'W-5', 'W-6', 'W-7', 'W-8'];
      let RainComb = 0, TempSum = 0, HumSum = 0, validWeeks = 0;
      lags.forEach(w => {
        if (weeklyData[w]) {
          RainComb += (weeklyData[w].rainfall || 0);
          TempSum += (weeklyData[w].temperature || 0);
          HumSum += (weeklyData[w].humidity || 0);
          validWeeks++;
        }
      });
      const TempComb = TempSum / validWeeks;
      const HumComb = HumSum / validWeeks;
      const Reffect = RainComb * Math.exp(-RainComb / 200);
      const Teffect = -(Math.pow(TempComb - 25, 2)) + 100;
      const finalScore = Math.min(Math.max(Math.round((0.4 * Reffect) + (0.35 * Teffect) + (0.25 * (HumComb > 60 ? HumComb : 0))), 0), 100);

      let level = 'LOW';
      if (finalScore > 75) level = 'HIGH';
      else if (finalScore >= 35) level = 'MEDIUM';

      setPrediction({ score: finalScore, level });
      if (level === 'HIGH') handleDispatch();
      setIsAnalyzing(false);
    }, 1500);
  };

  if (loading) return <div className="min-h-screen bg-slate-950 flex items-center justify-center text-blue-500 font-black italic">SYNCING NODE...</div>;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-300 p-6 md:p-12 max-w-7xl mx-auto font-sans">
      <header className="mb-12 flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-black text-white italic uppercase tracking-tighter">Clima-Care</h1>
          <p className="text-[10px] font-bold text-slate-600 uppercase tracking-[0.5em]">Pediatric Malaria Surveillance</p>
        </div>
        <div className="text-right hidden md:block">
           <p className="text-[9px] font-black text-slate-700 uppercase tracking-widest">Last Sync</p>
           <p className="text-xs font-bold text-blue-900">{weeklyData?.timestamp?.toDate().toLocaleDateString('en-GB', {day: '2-digit', month: 'long', year: 'numeric'})}</p>
        </div>
      </header>

      <main className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-7 space-y-6">
          {!prediction ? (
            <button onClick={runPrediction} disabled={isAnalyzing} className="w-full py-24 bg-blue-600 hover:bg-blue-500 rounded-[3rem] font-black uppercase tracking-[0.4em] text-white shadow-2xl transition-all">
              {isAnalyzing ? "Processing Biological Synergies..." : "Run Risk Assessment"}
            </button>
          ) : (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
              <div className={`bg-slate-900 border-t-8 rounded-[3rem] p-10 shadow-2xl ${prediction.level === 'HIGH' ? 'border-t-red-600' : prediction.level === 'MEDIUM' ? 'border-t-yellow-500' : 'border-t-emerald-500'}`}>
                <div className="flex justify-between items-center mb-10">
                  <h2 className={`text-6xl font-black italic ${prediction.level === 'HIGH' ? 'text-red-500' : prediction.level === 'MEDIUM' ? 'text-yellow-500' : 'text-emerald-500'}`}>
                    {prediction.level} RISK
                  </h2>
                  <div className="text-right">
                    <p className="text-4xl font-black text-white">{prediction.score}</p>
                    <p className="text-[9px] font-bold text-slate-600 uppercase tracking-tighter">Risk Index</p>
                  </div>
                </div>

                <div className="mb-8">
                  <p className="text-[10px] font-black text-blue-500 uppercase tracking-widest mb-2">Climate Condition Note</p>
                  <p className="text-lg text-white font-medium leading-relaxed italic">"{solutionPlans[prediction.level].note}"</p>
                </div>

                <div className="bg-black/40 p-8 rounded-[2.5rem] border border-white/5 mb-8">
                  <p className="text-[10px] font-black text-blue-500 uppercase tracking-widest mb-4">Required Actions</p>
                  <ul className="space-y-3">
                    {solutionPlans[prediction.level].actions.map((action, idx) => (
                      <li key={idx} className="flex gap-3 text-sm text-slate-300 leading-snug">
                        <span className="text-blue-500 font-bold">•</span> {action}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-6 border-t border-white/5">
                  <p className="text-[10px] font-black text-blue-500 uppercase tracking-widest mb-2">Intervention Objective</p>
                  <p className="text-sm text-slate-400 font-medium">{solutionPlans[prediction.level].objective}</p>
                </div>
              </div>

              <div className="bg-black border border-slate-800 rounded-[3rem] p-8 flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Broadcast Gateway</p>
                  <p className="text-[10px] text-slate-600 font-bold uppercase mt-1">
                    {prediction.level === 'HIGH' ? "Protocol: Auto-Dispatched to Healthcare Network" : "Manual Broadcast Available"}
                  </p>
                </div>
                <button onClick={handleDispatch} className={`px-10 py-5 rounded-2xl font-black text-[10px] uppercase tracking-widest transition-all ${dispatchStatus === 'sent' ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-white'}`}>
                  {dispatchStatus === 'idle' && 'Manual Dispatch'}
                  {dispatchStatus === 'sending' && '📡 Transmitting...'}
                  {dispatchStatus === 'sent' && '✓ Success'}
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-5">
          <section className="bg-slate-900/50 border border-slate-800 rounded-[3rem] p-8">
            <p className="text-[10px] font-black text-slate-500 uppercase mb-8 tracking-widest text-center">8-Week Meteorological History</p>
            <div className="flex gap-2 mb-8 overflow-x-auto no-scrollbar pb-2">
              {['W-8', 'W-7', 'W-6', 'W-5', 'W-4', 'W-3', 'W-2', 'W-1'].map(w => (
                <button key={w} onClick={() => setActiveHistoryTab(w)} className={`min-w-[85px] py-4 rounded-2xl border transition-all ${activeHistoryTab === w ? 'bg-blue-600 border-blue-400 text-white' : 'bg-black/20 border-white/5 text-slate-600'}`}>
                  <span className="text-[11px] font-black">{w}</span>
                </button>
              ))}
            </div>

            <div className="bg-black/40 p-8 rounded-[2.5rem] border border-white/5 space-y-8">
                <div className="text-center pb-4 border-b border-white/5">
                   <p className="text-[9px] font-black text-blue-500 uppercase tracking-widest mb-1">Time Period</p>
                   <p className="text-xs font-bold text-white uppercase">{getWeekRange(activeHistoryTab)}</p>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="text-center">
                    <p className="text-[8px] text-slate-600 font-black uppercase mb-1">Rain</p>
                    <p className="text-xl font-black text-blue-400">{weeklyData?.[activeHistoryTab]?.rainfall ?? 0}<span className="text-[10px] ml-0.5">mm</span></p>
                  </div>
                  <div className="text-center border-x border-white/5">
                    <p className="text-[8px] text-slate-600 font-black uppercase mb-1">Temp</p>
                    <p className="text-xl font-black text-orange-400">{weeklyData?.[activeHistoryTab]?.temperature ?? 0}<span className="text-[10px] ml-0.5">°C</span></p>
                  </div>
                  <div className="text-center">
                    <p className="text-[8px] text-slate-600 font-black uppercase mb-1">Hum</p>
                    <p className="text-xl font-black text-emerald-400">{weeklyData?.[activeHistoryTab]?.humidity ?? 0}<span className="text-[10px] ml-0.5">%</span></p>
                  </div>
                </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
