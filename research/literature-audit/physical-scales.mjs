// Deterministic analytical sanity checks, not sensor measurements or performance predictions.
function auditBounds(){
 const c=299792458, fc=2.4e9, lambda=c/fc, N=16380, n=5;
 const round=(x)=>+x.toPrecision(7);
 const snapshots=[16e6,40e6,80e6].map(fs=>({sample_rate_hz:fs,max_samples:N,max_snapshot_ms:round(1000*N/fs),fft_bin_spacing_hz:round(fs/N)}));
 const bandwidths=[250e3,20e6,40e6,80e6].map(B=>({assumed_usable_known_waveform_bandwidth_hz:B,nominal_excess_path_resolution_m:round(c/B),nominal_monostatic_range_resolution_m:round(c/(2*B))}));
 const speeds=[.1,.2,1].map(v=>({target_speed_mps:v,max_abs_bistatic_doppler_hz:round(2*v/lambda),nominal_fourier_window_s_for_one_bin_at_that_frequency:round(lambda/(2*v))}));
 const off=[1,5,19000,21000].map(f=>({differential_frequency_error_hz:f,equivalent_path_rate_error_mps:round(lambda*f)}));
 const sub=(a,b)=>a.map((v,i)=>v-b[i]);const unit=a=>a.map(v=>v/Math.hypot(...a));const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
 function rate(x,v,a,b){const u=unit(sub(x,a)),w=unit(sub(x,b));return dot(u.map((q,i)=>q+w[i]),v)/lambda;}
 const x=[5,5,1.1],v=[1,0,0],a=[0,5,1.1];
 const geometry=[
 {receiver:[0,5,1.1],case:"co-located ideal"},
 {receiver:[10,5,1.1],case:"opposite ends, target on direct line"},
 {receiver:[5,0,1.1],case:"orthogonal"},
 ].map(q=>({...q,signed_path_doppler_hz:round(rate(x,v,a,q.receiver))}));
 const radar={nodes:n,range_bins:16,doppler_bins:20,nominal_scalar_power_samples_per_joint_frame:n*16*20,grid_cells:6728,linear_single_amplitude_per_cell_nullspace_dimension_lower_bound:6728-n*16*20,conditional_static_linear_rank_upper_bound:n*16};
 if(geometry[1].signed_path_doppler_hz!==0 || Math.abs(geometry[0].signed_path_doppler_hz-2/lambda)>1e-5 || !(snapshots[0].fft_bin_spacing_hz>speeds[2].max_abs_bistatic_doppler_hz))throw Error("physical sanity checks failed");
 return {notes:"Analytical scales only. FFT spacing is not an absolute estimation limit; sub-bin frequency estimation may be possible at sufficient SNR. Delay scales require usable known waveform bandwidth, not ADC sample rate. The static rank bound assumes separable fixed Doppler response in each sensor and a linear single-amplitude-per-voxel model; it does not apply universally. Signed Doppler follows positive path-length derivative; receiver convention may differ.",lambda_m:round(lambda),snapshots,bandwidths,speeds,offsets:off,geometry,radar};
}
console.log(JSON.stringify(auditBounds(),null,2));
