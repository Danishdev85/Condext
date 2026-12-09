import Icon from "../components/Icon";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

const slides = [
 {
 icon: "spark",
 title: "Assalam o Alaikum, welcome to Condext",
 text: "I am your personal AI content agent. I plan your social media content, so you can focus on running your business.",
 },
 {
 icon: "search",
 title: "First, I understand your business",
 text: "I will ask you a few simple questions about your business and look at your Instagram account to see how it is doing right now.",
 },
 {
 icon: "calendar",
 title: "Then, I build your content plan",
 text: "Post ideas, captions and designs, for a week or a full month. You approve everything, change anything, and nothing is final without you.",
 },
];

export default function Welcome() {
 const [step, setStep] = useState(0);
 const navigate = useNavigate();
 const last = step === slides.length - 1;
 const s = slides[step];

 return (
 <div className="min-h-screen flex items-center justify-center px-4 py-10">
 <div className="w-full max-w-lg text-center">
 <div key={step} className="page-in">
 <div className="w-24 h-24 mx-auto rounded-[2rem] bg-white shadow-xl shadow-carrot-500/10 border border-carrot-100 flex items-center justify-center text-5xl"><Icon name={s.icon} size={42} className="text-carrot-600" /></div>
 <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight mt-8 leading-tight">{s.title}</h1>
 <p className="text-lg text-cocoa/60 font-medium mt-4 leading-relaxed max-w-md mx-auto">{s.text}</p>
 </div>
 <div className="flex items-center justify-center gap-2 mt-10">
 {slides.map((_, i) => (
 <span key={i} className={"h-2.5 rounded-full transition-all " + (i === step ? "w-9 bg-gradient-to-r from-carrot-500 to-carrot-700" : "w-2.5 bg-carrot-200")} />
 ))}
 </div>
 <div className="mt-8 flex flex-col items-center gap-4">
 {last ? (
 <button className="btn-primary text-lg px-12 py-4" onClick={() => navigate("/setup")}>Get Started →</button>
 ) : (
 <button className="btn-primary text-lg px-12 py-4" onClick={() => setStep(step + 1)}>Next →</button>
 )}
 {!last && (
 <button className="text-sm font-bold text-cocoa/40 hover:text-carrot-700" onClick={() => navigate("/setup")}>Skip intro</button>
 )}
 </div>
 </div>
 </div>
 );
}
