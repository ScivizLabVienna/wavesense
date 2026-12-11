// Synthetic research diagnostic: unresolved coherent returns; no hardware data.
function experiment(){
  const R=16,D=20,N=R*D, K=[1,4,16], M=32, sigma=.1, lambda=299792458/24e9, seed=2026121015;
  let state=seed, checks=0;
  const u=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state+.5)/4294967296};
  const g=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
  const check=(ok,msg)=>{if(!ok)throw Error(msg);checks++};
  const layouts=[[[0,0,1.1],[10,0,1.1],[10,10,1.1],[0,10,1.1],[5,0,2.7]],[[0,5,1.0],[5,0,2.4],[10,5,1.0],[5,10,2.2],[0,0,1.5]]];
  const cases=["empty","additive_control","locked_phase","independent_phase","clutter_removal"];
  const accum=()=>({maps:0,target_bins:0,positive_hits:0,signed_hits:0,positive_false_maps:0,signed_false_maps:0,negative_target_residuals:0,relative_mean_bias:0});
  const result=[];
  // Hard-bin scatterer fixture; phases generated within one receiver, never across nodes.
  function scene(layout){
    const p=[2+6*u(),2+6*u(),.6+1.4*u()];
    return layout.map(s=>{
      const r=Math.hypot(...p.map((x,i)=>x-s[i]));
      const j=Math.floor(r/.7)*D+10;check(j>=0&&j<N,"target in tensor");
      const b=Array.from({length:N},()=>.05+.45*u());
      b[j]=.7+.6*u();
      const a=.45+.4*u(), phi=2*Math.PI*u();
      return {j,b,a,phi};
    });
  }
  function baseline(b){
    return b.map(x=>{let v=0;for(let t=0;t<M;t++)v+=(x+sigma*g())**2+(sigma*g())**2;return v/M});
  }
  function windows(o,ref,mode){
    const sums=new Float64Array(N), out=[];
    const {b,a,j,phi}=o;
    for(let t=1;t<=16;t++){
      const phase=mode==="independent_phase"?2*Math.PI*u():phi;
      for(let i=0;i<N;i++){
        let re=b[i],im=0,extra=0;
        if(i===j){
          if(mode==="locked_phase"||mode==="independent_phase"){re+=a*Math.cos(phase);im+=a*Math.sin(phase)}
          if(mode==="additive_control")extra=a*a;
          if(mode==="clutter_removal")re*=.5;
        }
        sums[i]+=(re+sigma*g())**2+(im+sigma*g())**2+extra;
      }
      if(K.includes(t)){
        const delta=Array.from(sums,(x,i)=>x/t-ref[i]);
        // Plug-in variance for a complex Gaussian empty baseline, real/imag SD sigma.
        const z=delta.map((d,i)=>d/Math.sqrt((4*sigma*sigma*Math.max(0,ref[i]-2*sigma*sigma)+4*sigma**4)*(1/t+1/M)));
        check(z.every(Number.isFinite),"finite standardized residual");
        out.push({z,delta:delta[j]});
      }
    }
    return out;
  }
  const q=(a,p)=>[...a].sort((a,b)=>a-b)[Math.min(a.length-1,Math.ceil(p*a.length)-1)];
  for(let l=0;l<layouts.length;l++){
    const c=K.map(()=>({p:[],s:[]}));
    for(let sc=0;sc<48;sc++)for(const o of scene(layouts[l])){
      const w=windows(o,baseline(o.b),"empty");
      w.forEach(({z},k)=>{c[k].p.push(Math.max(...z));c[k].s.push(Math.max(...z.map(Math.abs)))});
    }
    const thresholds=c.map(x=>({p:q(x.p,.95),s:q(x.s,.95)}));
    const metrics=Object.fromEntries(cases.map(mode=>[mode,K.map(accum)]));
    for(let sc=0;sc<80;sc++)for(const o of scene(layouts[l])){
      const ref=baseline(o.b);
      for(const mode of cases){
        windows(o,ref,mode).forEach(({z,delta},k)=>{
          const m=metrics[mode][k], {p,s}=thresholds[k], present=mode!=="empty"&&mode!=="clutter_removal";
          m.maps++;if(present){m.target_bins++;m.positive_hits+=+(z[o.j]>p);m.signed_hits+=+(Math.abs(z[o.j])>s);m.negative_target_residuals+=+(delta<0);m.relative_mean_bias+=(delta-o.a**2)/o.a**2;}
          m.positive_false_maps+=+z.some((v,i)=>(!present||i!==o.j)&&v>p);
          m.signed_false_maps+=+z.some((v,i)=>(!present||i!==o.j)&&Math.abs(v)>s);
          check(!present||m.positive_hits<=m.target_bins&&m.signed_hits<=m.target_bins,"count bounds");
        });
      }
    }
    for(const mode of cases)for(const m of metrics[mode]){
      check(m.maps===400,"map count");
      m.relative_mean_bias=m.target_bins?m.relative_mean_bias/m.target_bins:null;
    }
    result.push({layout:l+1,thresholds,metrics});
  }
  // Exact no-change despite added equal-amplitude scatterer, and exact cancellation.
  const power=(b,a,p)=>(b+a*Math.cos(p))**2+(a*Math.sin(p))**2;
  check(Math.abs(power(1,1,2*Math.PI/3)-1)<1e-12,"equal power ambiguity");
  check(power(1,1,Math.PI)<1e-12,"destructive cancellation");
  check(Math.abs(4*Math.PI*(lambda/4)/lambda-Math.PI)<1e-12,"monostatic phase scale");
  return {seed,checks,shape:[R,D],window_frames:K,baseline_frames:M,noise_component_sd:sigma,wavelength_m:lambda,monostatic_half_cycle_displacement_m:lambda/4,calibration_maps:480,test_receiver_windows:4000,test_layouts:result,notes:"Synthetic independent receiver-local complex hard-bin fixture; no raw IQ or phase observations for inference, no object localization, calibrated hardware or latency. False maps contain at least one threshold exceedance outside true bin (or anywhere for empty/clutter removal)."};
}
console.log(JSON.stringify(experiment(),null,2));
