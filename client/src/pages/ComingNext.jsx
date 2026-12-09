export default function ComingNext({ title, text }) {
 return (
 <div className="card p-10 text-center max-w-xl mx-auto mt-10">
 <div className="text-5xl mb-4"></div>
 <h1 className="text-2xl font-extrabold">{title}</h1>
 <p className="text-cocoa/55 font-medium mt-3 leading-relaxed">{text}</p>
 </div>
 );
}
