// Idealized reference/echo DSP sanity test, not a hardware result.
function sdrExperiment(){
 const fs=16000,N=16000, f=37, cfo=317, seed=98172;let state=seed;
 const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return(state+.5)/4294967296};
 const norm=()=>Math.sqrt(-2*Math.log(rand()))*Math.cos(2*Math.PI*rand());
 const cases=[];
 // Synthetic already-separated reference and echo baseband streams. No claim of ESP hardware access to such streams.
 for(const noise of [.02,.15,.4])for(const residual of [0,5,50]){
  const ref=[],echo=[];
  for(let i=0;i<N;i++){
   const t=i/fs,a=2*Math.PI*cfo*t+.2*Math.sin(2*Math.PI*93*t),b=a+2*Math.PI*(f+residual)*t+.8;
   const amp=1+.2*Math.sin(2*Math.PI*3*t);
   ref.push([amp*Math.cos(a)+noise*norm(),amp*Math.sin(a)+noise*norm()]);
   echo.push([.3*Math.cos(b)+noise*norm(),.3*Math.sin(b)+noise*norm()]);
  }
  function estimate(a,b){
   // Frequency of b*conj(a) by summed lag correlation. Uses only synthetic channels.
   const lag=32;let re=0,im=0,den=0,prev=[];
   for(let i=0;i<N;i++){
    const [ar,ai]=a[i],[br,bi]=b[i];
    prev.push([br*ar+bi*ai,bi*ar-br*ai]);
    if(i>=lag){const [x,y]=prev[i],[u,v]=prev[i-lag];re+=x*u+y*v;im+=y*u-x*v;den+=Math.hypot(x,y)*Math.hypot(u,v);}
   }
   return {estimated_hz:Math.atan2(im,re)*fs/(2*Math.PI*lag),coherence:Math.hypot(re,im)/den};
  }
  const v=estimate(ref,echo);
  cases.push({noise_std:noise,unshared_cfo_hz:residual,estimated_hz:+v.estimated_hz.toFixed(3),error_vs_true_hz:+(v.estimated_hz-f).toFixed(3),lag_coherence:+v.coherence.toFixed(3)});
 }
 if(Math.abs(cases[0].error_vs_true_hz)>.5)throw Error("common reference sanity test failed");
 return {seed,fs_hz:fs,duration_s:N/fs,true_doppler_hz:f,shared_cfo_hz:cfo,cases,notes:"Illustrative DSP unit test on already-separated complex reference and echo, not a radio simulation. Residual differential CFO is indistinguishable from Doppler. Single-antenna ESP receivers do not automatically provide these two streams. No SDR fusion enabled."};
}
console.log(JSON.stringify(sdrExperiment(),null,2));
